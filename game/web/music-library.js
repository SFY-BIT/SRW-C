import { t } from "./i18n.js";
import { assetUrl } from "./assets.js";

import { battleSelectableTracks, bgmPackOptions, musicCatalog, normalizeBgmPack, songInfo } from "./battle-music.js";

export function battleBgmSelector({battleBgm, bgmPack, onBattleBgmChange, onBgmPackChange}) {
  const frag = document.createDocumentFragment();
  const packLabel = document.createElement("label");
  packLabel.className = "setting battle-bgm";
  packLabel.innerHTML = `<span>${t("BGM 曲库")}</span><select id="bgmPack"></select>`;
  const packSelect = packLabel.querySelector("select");
  for (const {id, label} of bgmPackOptions) packSelect.add(new Option(t(label), id));
  packSelect.value = normalizeBgmPack(bgmPack);
  packSelect.onchange = () => onBgmPackChange?.(packSelect.value);
  frag.append(packLabel);

  const label = document.createElement("label");
  label.className = "setting battle-bgm";
  label.innerHTML = `<span>${t("对战 BGM 偏好")}</span><select id="battleBgm"></select>`;
  const select = label.querySelector("select");
  select.add(new Option(t("跟随战场"), "auto"));
  const tracks = battleSelectableTracks();
  for (const {id, label: groupLabel} of bgmPackOptions) {
    const group = document.createElement("optgroup");
    group.label = t(groupLabel);
    for (const {track, title} of tracks.filter(s => s.pack === id)) group.append(new Option(t(title), track));
    if (group.children.length) select.append(group);
  }
  select.value = songInfo(battleBgm)?.battleSelectable ? battleBgm : "auto";
  select.onchange = () => onBattleBgmChange(select.value);
  frag.append(label);
  return frag;
}

export function showMusicLibrary(page, stages, audio, opts = {
  battleBgm:audio.settings.battleBgm,
  bgmPack:audio.settings.bgmPack,
  onBattleBgmChange:track => { audio.settings.battleBgm = track; },
  onBgmPackChange:pack => { audio.settings.bgmPack = pack; },
}) {
  const tracks = musicCatalog();
  const library = document.createElement("div");
  library.className = "music-library";
  library.innerHTML = `
    <div class="music-controls"><section class="music-player" aria-label="${t("试听播放器")}">
      <img class="music-cover" alt="">
      <div class="music-player-info">
        <div class="music-status" role="status"></div>
        <h3></h3><p></p>
        <button class="music-toggle"></button>
      </div>
    </section></div>
    <section class="music-catalog" aria-label="${t("曲目列表")}">
      <div class="music-filters" role="group" aria-label="${t("曲目分类")}"></div>
      <div class="music-tracks"></div>
    </section>`;
  page.append(library);
  library.querySelector(".music-controls").append(battleBgmSelector(opts));
  const cover = library.querySelector(".music-cover");
  const status = library.querySelector(".music-status");
  const toggle = library.querySelector(".music-toggle");
  const filters = library.querySelector(".music-filters");
  const list = library.querySelector(".music-tracks");
  let request = 0, state, selected;

  function scene(id) {
    const song = songInfo(id);
    const base = t(stages[song.stage]?.name ?? song.scene);
    if (song.pack === "official") return `${t("官方")} · ${base}`;
    if (song.pack === "srw") return `SRW-C · ${base}`;
    return base;
  }
  function name(id) { return t(songInfo(id).title); }

  function setState(next) {
    state = next;
    const id = selected;
    const canPause = state === "playing" || state === "loading";
    const action = canPause ? t("暂停") : state === "error" ? t("重试") : t("继续播放");
    status.textContent = { playing: t("正在播放"), paused: t("已暂停"), loading: t("正在载入"), error: t("暂时无法播放") }[state];
    toggle.textContent = action;
    toggle.setAttribute("aria-label", action + "《" + name(id) + "》");
    for (const row of list.children) {
      const active = row.dataset.track === id;
      row.setAttribute("aria-current", String(active));
      row.dataset.pause = String(active && canPause);
      row.setAttribute("aria-label", (active ? action : t("播放")) + "《" + name(row.dataset.track) + "》 · " + scene(row.dataset.track));
    }
  }

  async function select(id, paused) {
    const revision = ++request;
    selected = id;
    const ready = audio.setMusic(id, { paused, fadeMs:180 });
    cover.src = assetUrl(songInfo(id).cover);
    library.querySelector("h3").textContent = name(id);
    library.querySelector(".music-player-info p").textContent = scene(id);
    setState(paused ? "paused" : audio.playing?.track === id ? "playing" : "loading");
    await ready;
    if (!paused && revision === request && library.isConnected)
      setState(audio.playing?.track === id || audio.hidden ? "playing" : "error");
  }

  function audition(id) {
    audio.activate();
    audio.interfaceCue("ui_select");
    select(id, id === audio.track && (state === "playing" || state === "loading"));
  }
  toggle.onclick = () => audition(selected);

  for (const {track:id} of tracks) {
    const row = document.createElement("button");
    row.className = "music-track";
    row.dataset.track = id;
    row.innerHTML = '<span class="music-icon" aria-hidden="true"></span><strong></strong><small></small>';
    row.querySelector("strong").textContent = name(id);
    row.querySelector("small").textContent = scene(id);
    row.onclick = () => audition(id);
    list.append(row);
  }
  for (const [filterKey, label, match] of [
    ["all", t("全部 BGM"), () => true],
    ["official", t("官方 BGM"), song => song.pack === "official"],
    ["srw", t("SRW-C 曲库"), song => song.pack === "srw"],
    ["system", t("系统音乐"), song => song.category === "system"],
  ]) {
    const button = document.createElement("button");
    button.textContent = label;
    const count = document.createElement("small");
    count.textContent = tracks.filter(match).length;
    button.append(count);
    button.setAttribute("aria-pressed", String(filterKey === "all"));
    button.onclick = () => {
      for (const filter of filters.children) filter.setAttribute("aria-pressed", String(filter === button));
      for (const row of list.children)
        row.hidden = !match(songInfo(row.dataset.track));
      audio.interfaceCue("ui_select");
    };
    filters.append(button);
  }
  select(audio.track, audio.paused);
  filters.firstElementChild.focus({ preventScroll: true });
}
