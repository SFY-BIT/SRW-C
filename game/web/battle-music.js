import {stageTrack,stageEntry} from "./stage-packages.js";
import { vocalTracks, officialVocalTracks } from "./vocal-tracks.js";
import { loopStarts } from "./music-loops.js";

export const DEFAULT_BGM_PACK = "srw";
export const bgmPackOptions = [
  { id: "official", label: "官方 BGM" },
  { id: "srw", label: "SRW-C 曲库" },
];

function systemSong(track, title, scene, cover) {
  return {track, title, scene, cover, loop:loopStarts[track],
    category:"system", pack:"system", battleSelectable:false};
}

function battleEntries(entries, pack) {
  return Object.entries(entries).map(([stage, song]) => ({
    ...song, stage, loop:0, category:"battle", pack, battleSelectable:true,
    cover:`assets/arena-previews/${stage}.webp`,
  }));
}

const catalog = [
  systemSong("menu", "星航待命", "主菜单", "assets/skin/duel.webp"),
  systemSong("select", "整备航线", "角色与战场选择", "assets/skin/nebula.webp"),
  ...battleEntries(officialVocalTracks, "official"),
  ...battleEntries(vocalTracks, "srw"),
  systemSong("victory", "凯旋着陆", "胜利结算", "assets/skin/selene-home.webp"),
  systemSong("defeat", "余光未熄", "败北结算", "assets/skin/chloe-home.webp"),
];
const metadata = new Map(catalog.map(song => [song.track, song]));
export function musicCatalog() { return [...catalog]; }
export function battleSelectableTracks() { return catalog.filter(song => song.battleSelectable); }
export function songInfo(track) {
  if (track?.startsWith("stages/")) {
    const stage = stageEntry(track.slice(7));
    if (stage?.assets.music) return {title:stage.musicTitle ?? stage.name,track,loop:0};
  }
  return metadata.get(track);
}

export function normalizeBgmPack(pack) {
  return pack === "official" || pack === "srw" ? pack : DEFAULT_BGM_PACK;
}

export function battleSong(stage, preferredTrack = "auto", pack = DEFAULT_BGM_PACK) {
  const preferred = songInfo(preferredTrack);
  if (preferred?.battleSelectable) return {track: preferred.track, entry: 0};
  const chosenPack = normalizeBgmPack(pack);
  const stageDef = stageEntry(stage);
  if (stageDef?.assets.music && !Object.hasOwn(vocalTracks, stage))
    return {track: "stages/" + stage, entry: 0};
  const theme = stageDef?.theme ?? stage;
  const bank = chosenPack === "official" ? officialVocalTracks : vocalTracks;
  const track = bank[theme]?.track ?? stageTrack(stage);
  return {track, entry:0};
}
