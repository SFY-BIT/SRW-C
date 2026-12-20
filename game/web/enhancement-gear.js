import * as T from "three";

// Each half is one coloured mesh. Folded edges retain a silhouette at grazing angles.
function panels() {
  const positions=[], colors=[];
  function tri(a,b,c,x,y=x,z=x) {
    positions.push(...a,...b,...c);
    for(const rgb of [x,y,z]) new T.Color(rgb).toArray(colors,colors.length);
  }
  function vane(a,b,width,[dark,mid,hot],bend=0) {
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    const at=(t,u,v)=>[a[0]+dx*t-dy*u/d,a[1]+dy*t+dx*u/d,a[2]+(b[2]-a[2])*t+v];
    const edge=at(.52,width+bend,0),heel=at(.34,-width+bend,0);
    for(const side of [-1,1]){
      const ridge=at(.44,bend,side*width*.58);
      tri(a,edge,ridge,dark,mid,hot);
      tri(edge,b,ridge,mid,hot,hot);
      tri(a,ridge,heel,dark,mid,dark);
      tri(heel,ridge,b,dark,mid,hot);
    }
  }
  function arc(r,start,end,width,z,ink,light) {
    const point=(angle,rad)=>[rad*Math.cos(angle),rad*Math.sin(angle),z+.12*Math.sin(2*angle)];
    for(let j=0;j<24;j++){
      const a=start+(end-start)*j/24,b=start+(end-start)*(j+1)/24;
      const i=point(a,r-width),o=point(a,r),p=point(b,r),q=point(b,r-width);
      tri(i,o,p,ink,light,light);tri(i,p,q,ink,light,ink);
    }
  }
  function mesh(){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  }
  return {vane,arc,mesh};
}

const profiles={
  sylvie:{timer:"phantomTicks",height:1.22,tint:0x86ffdc,sweep:.42,
    build({vane}){
      const jade=[0x064338,0x00db93,0xcaffed], brass=[0x704521,0xf6b957,0xfffbd4];
      // A rigid gold leading spar and four swept, separated sheets of light.
      vane([.09,0,0],[1.67,1.19,-.48],.082,brass,-.1);
      for(const [j,[x,y,z,w]] of [[1.94,1.07,-.60,.20],[1.86,.36,-.94,.19],
        [1.58,-.26,-1.08,.17],[1.04,-.82,-.88,.14]].entries()){
        const root=[.12,-j*.06,0];
        vane(root,[x,y,z],w,jade,-.09);
        vane([.41,.005-j*.102,-.21],[x*.9,y*.88,z*.82],.026,[0x09d494,0x9affdc,0xffffff]);
      }
    }},
  meridian:{timer:"syncTicks",height:1.18,tint:0xd5bcff,sweep:.63,
    build({arc,vane},side){
      const color=side<0?0x278aff:0xff345d;
      // Opposite poles of a tilted orbital plane, open above and below the pilot.
      const from=side<0?-.51:-1.04,to=side<0?1.04:.51;
      arc(1.09,from,to,.17,-.12,0x100c2c,color);
      arc(1.12,from,to,.036,-.12,color,0xffffff);
      arc(1.26,from+.16,to-.16,.048,-.34,0x170e37,color);
      vane([.79,0,0],[1.46,-side*.33,-.37],.2,[0x19122a,color,0xffffff]);
      vane([.91,-side*.44,-.18],[.29,-side*1.17,-.49],.096,[0x0f0b28,color,0xffffff],-side*.15);
    }},
  noel:{timer:"mepeTicks",height:1.02,tint:0x9befff,sweep:.34,
    build({vane,arc}){
      const ice=[0x242357,0x65dcff,0xffffff];
      // Paired rail extensions and cyan exhaust streamers behind the escort.
      vane([.28,0,0],[.92,.98,-.69],.17,ice);
      vane([.32,0,0],[1.31,.56,-.95],.13,[0x342568,0xff70bf,0xfff4ff]);
      vane([.33,0,0],[1.16,-.67,-1.62],.18,ice,.13);
      vane([.34,0,0],[.67,-.85,-1.34],.1,ice);
      arc(.81,-.47,.49,.075,-.46,0x633b99,0xffecff);
    }},
  dingirsu:{timer:"dingirsuEnhanceTicks",height:1.3,tint:0xffca53,sweep:.24,shrink:.55,opacity:.3,z:-.3,
    build({arc,vane}){
      const gold=[0x5b331c,0xf69220,0xfff5a1];
      // A thin frame around the spiral tower: it must never hide the pilot or the target.
      for(let j=0;j<2;j++){
        const x=.66+j*.42,y=1.3-j*.36,z=-.72+j*.16;
        vane([.27+j*.29,-.62,-.07],[x,y,z],.15,[0x09091b,0x302941,0xbd7422]);
        vane([.32+j*.29,-.48,-.04],[x+.1,y+.08,z+.04],.04,gold,-.135);
      }
      arc(1.2,-.38,.36,.07,-.34,0x241226,0xffc858);
    }}
};

export function buildEnhancement(body,id){
  if(!Object.hasOwn(profiles,id))return null;
  const profile=profiles[id];
  const mount=new T.Group();
  mount.name=id+"Enhancement";
  mount.position.set(0,profile.height,profile.z??-.24);
  mount.visible=false;
  const halves=[-1,1].map(side=>{
    const p=panels();profile.build(p,side);
    const mesh=p.mesh();mesh.scale.x=side;
    // Dingirsu's frame must not hide the pilot or the target from the chase camera.
    if(profile.shrink)mesh.geometry.scale(profile.shrink,profile.shrink,profile.shrink);
    if(profile.opacity!=null){
      mesh.material.transparent=true;mesh.material.opacity=profile.opacity;
      mesh.material.depthWrite=false;mesh.material.forceSinglePass=true;
    }
    mount.add(mesh);return mesh;
  });
  // A transient rim opens outward on activation and collapses on expiry.
  const burst=panels();
  const count=id==="dingirsu"?10:id==="noel"?8:16;
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count,delta=2*Math.PI/count;
    const tint=id==="meridian" ? (Math.cos(a)<0?0x55adff:0xff5b87) : profile.tint;
    const point=(r,z)=>[r*Math.cos(a),r*Math.sin(a),z];
    burst.arc(1,a+.01,a+delta*.90,.06,-.28,tint,0xffffff);
    burst.vane(point(.76,-.27),point(i%2?1.12:1.36,-.62),.036,[tint,0xffffff,tint]);
  }
  const ring=burst.mesh();
  ring.material.transparent=true;
  ring.material.depthWrite=false;
  ring.material.forceSinglePass=true;
  mount.add(ring);body.add(mount);
  return {profile,mount,halves,ring,active:false,changed:-Infinity};
}

export function placeEnhancement(fx,a,reduced=false){
  const {profile,mount,halves,ring}=fx;
  const active=!a.dead && a[profile.timer]>0;
  if(a.dead || a.time<fx.changed)fx.changed=-Infinity;
  else if(active!==fx.active)fx.changed=a.time;
  fx.active=active;
  const age=a.time-fx.changed;
  const close=!active && !reduced && age<12;
  mount.visible=active || close;
  if(!mount.visible)return;
  const open=reduced || !active ? 1 : 1-(1-Math.min(1,age/18))**2;
  const breathe=reduced?0:.038*Math.sin(a.time*.074);
  for(const mesh of halves){
    const side=mesh.scale.x;
    mesh.rotation.y=side*(profile.sweep*(1-open)+breathe);
    mesh.rotation.z=side*((1-open)*.78+breathe);
    mesh.scale.y=mesh.scale.z=.55+.45*open;
    mesh.visible=active;
    // Preserve the launch flash even when the activation is cancelled into a shot.
    mesh.material.color.setScalar(1+(!reduced && age<12 ? 2*(1-age/12) : 0));
  }
  ring.visible=!reduced && age<(active?22:12);
  if(ring.visible){
    const t=age/(active?22:12);
    ring.rotation.z=active ? .32*t : -.42*t;
    ring.rotation.x=active ? .26 : -.56;
    ring.scale.setScalar(active ? .38+1.68*t : 1.52-.92*t);
    ring.material.opacity=.96*(profile.opacity??1)*(1-t*t);
  }
}
