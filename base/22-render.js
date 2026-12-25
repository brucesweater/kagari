'use strict';
/* KAGARI renderer (page only). Raw WebGL2, forward HDR shading with procedural materials, 3 sun/moon shadow cascades,
   light volumes (sky + lantern), physical-ish sky, water pass with reflections, bloom, filmic tone curve, FXAA, dynamic resolution.
   Camera: yaw 0 looks toward +z (south), yaw grows toward +x; pitch > 0 looks up. Metres everywhere.
   Public: K.gfx (see SPEC section 7). Extra: K.gfx.lightWindow(level, x0,y0,z0) tells where a light volume's window starts (metres);
   by default the windows are centred on the camera. */
if (K.IS_PAGE) {
  const G = K.gfx = K.gfx || {};
  let gl, canvas, Q = 2, W = 1, H = 1, IW = 1, IH = 1, scale = 0.75, tq = null, tqOn = false, frame = 0, gpuMs = 0;
  const env = G.env = Object.assign({ time: 17.5, wind: [1, 0.3], fog: 1, flash: 0 }, G.env || {});
  const stats = G.stats = { fps: 0, ms: 0, gpu: 0, cpu: 0, draws: 0, quads: 0, scale: 0.75, tris: 0 };
  const nodes = new Set(); let objQ = [], dynL = [], ribQ = [], shpQ = [], shakeT = 0, shakeS = 0;
  const QL = [ // per quality: shadow size, max scale, bloom, ssr, cascades
    { sh: 1024, smax: 0.55, smin: 0.4, bloom: 0, ssr: 0, casc: 2 }, { sh: 1536, smax: 0.7, smin: 0.45, bloom: 1, ssr: 0, casc: 3 },
    { sh: 2048, smax: 0.75, smin: 0.5, bloom: 1, ssr: 1, casc: 3 }, { sh: 2048, smax: 1, smin: 0.6, bloom: 1, ssr: 1, casc: 3 }];

  // ---------------- small maths ----------------
  const M4 = K.m4, V3 = K.v3;
  const mul = (a, b, o = new Float32Array(16)) => M4.mul(a, b, o);
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const xf = (m, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; };

  // ---------------- GLSL ----------------
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArrayShadow;
`;
  const COMMON = `
uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLC; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSkyZ; uniform vec3 uSkyH; uniform vec3 uGnd;
uniform float uT; uniform float uNight; uniform float uFogD; uniform vec3 uLant; uniform float uFlash; uniform vec2 uWind;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float h13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 h22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.3); a*=.5; } return s; }
// sky radiance in a direction (HDR)
vec3 skyCol(vec3 d, bool disc){
  float y=max(d.y,0.); float hz=pow(1.-y,4.);
  vec3 c=mix(uSkyZ,uSkyH,hz);
  float sd=max(dot(d,uSun),0.); float sh=clamp(uSun.y*4.+.3,0.,1.);
  vec3 warm=mix(vec3(1.,.45,.2),vec3(1.,.85,.6),clamp(uSun.y*3.,0.,1.));
  c+=warm*(pow(sd,8.)*.35+pow(sd,64.)*.6)*sh*(.4+hz);
  c+=warm*hz*pow(sd,2.)*.25*sh;
  if(d.y<0.){ c=mix(c,uGnd*.5+uSkyH*.4,clamp(-d.y*6.,0.,1.)); }
  if(disc){
    if(sd>.99965) c+=vec3(40.,30.,20.)*sh*clamp(d.y*30.+.3,0.,1.);
    float md=dot(d,uMoon); if(md>.9993){ vec2 q=vec2(dot(d,normalize(cross(uMoon,vec3(0,1,0)))),d.y); c+=vec3(1.1,1.15,1.25)*(0.6+0.4*vn(q*900.))*uNight*1.6; }
    else c+=vec3(.5,.6,.9)*pow(max(md,0.),300.)*uNight*.4;
    if(uNight>0.&&d.y>0.){ vec3 sp=d*300.; float s=h13(floor(sp)); vec3 f=fract(sp)-.5; float st=smoothstep(.9965,1.,s)*smoothstep(.25,.0,length(f));
      st*=.6+.4*sin(uT*3.+s*400.); c+=vec3(.9,.95,1.)*st*uNight*3.*clamp(d.y*5.,0.,1.);
      c+=vec3(.25,.28,.4)*.08*uNight*smoothstep(.3,1.,vn(d.xz/(d.y+.2)*3.))*hz; }
    // clouds on a dome
    if(d.y>0.01){ vec2 cp=d.xz/(d.y+.08)*1.4+uWind*uT*.004; float cl=fbm(cp*1.3)*1.1-.35; cl=smoothstep(.15,.6,cl)*smoothstep(.0,.15,d.y);
      vec3 lit=mix(uSkyH*1.1,warm*1.4,pow(sd,4.)*sh)+uLC*.25; vec3 cc=mix(lit,uSkyZ*.7+uLC*.15,.4*fbm(cp*3.));
      cc=mix(cc,vec3(.04,.05,.08),uNight*.9); c=mix(c,cc,cl*.75); }
  }
  return c;
}
vec3 fogApply(vec3 col, vec3 wp, bool far){
  vec3 v=wp-uCam; float d=length(v); vec3 dir=v/max(d,1e-3);
  // height fog with low mist pooling under ~y 75
  float h0=uCam.y, h1=wp.y; float k=.018; float dh=h1-h0;
  float hf=abs(dh)<.5? exp(-k*(h0-62.)) : (exp(-k*(h0-62.))-exp(-k*(h1-62.)))/(k*dh);
  hf=clamp(hf,0.,6.);
  float od=max(d-38.,0.)*uFogD*(.25+hf*.6)*smoothstep(38.,70.,d);
  float tr=exp(-od);
  vec3 fc=skyCol(normalize(vec3(dir.x,max(dir.y,0.)*.5+.02,dir.z)),false);
  float sd=max(dot(dir,uSun),0.); fc+=uLC*pow(sd,6.)*.25;
  fc=mix(fc,fc*.6+uLant*.03,uNight*.5);
  return mix(fc,col,tr);
}
`;
  // lighting shared by terrain, objects and cubes
  const LIGHT = `
uniform highp sampler2DArrayShadow uShadow; uniform mat4 uShM[3]; uniform vec3 uShS; uniform int uNC; uniform float uShTx[3];
uniform highp sampler3D uLN; uniform highp sampler3D uLF; uniform vec3 uLNc; uniform vec3 uLFc; uniform float uLOk;
uniform vec4 uPL[32]; uniform vec4 uPC[32]; uniform int uNPL;
float shadowAt(vec3 wp, vec3 n, float vd){
  if(uLC.x+uLC.y+uLC.z<.001) return 0.;
  int c= vd<uShS.x?0: vd<uShS.y?1:2; if(c>=uNC) return 1.;
  vec3 p=wp+n*uShTx[c]*1.5+uL*uShTx[c]*.5;
  vec4 s=uShM[c]*vec4(p,1.); vec3 q=s.xyz*.5+.5;
  if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
  float r=1./float(textureSize(uShadow,0).x); float a=0.;
  a+=texture(uShadow,vec4(q.xy,float(c),q.z));
  a+=texture(uShadow,vec4(q.xy+vec2(r,r)*1.2,float(c),q.z));
  a+=texture(uShadow,vec4(q.xy+vec2(-r,r)*1.2,float(c),q.z));
  a+=texture(uShadow,vec4(q.xy+vec2(r,-r)*1.2,float(c),q.z));
  a+=texture(uShadow,vec4(q.xy+vec2(-r,-r)*1.2,float(c),q.z));
  a/=5.;
  float fade=c==uNC-1? smoothstep(uShS[c]*.98,uShS[c]*.8,vd):1.;
  return mix(1.,a,fade);
}
vec2 volLight(vec3 wp, vec3 n){
  if(uLOk<.5) return vec2(1.,0.);
  vec3 p=wp+n*.6;
  vec3 dn=abs(p-uLNc); float wn=smoothstep(62.,52.,max(dn.x,max(dn.y,dn.z)));
  vec3 df=abs(p-uLFc); float wf=smoothstep(250.,220.,max(df.x,df.z))*smoothstep(124.,110.,df.y);
  vec2 a=vec2(1.,0.);
  if(wf>0.) a=mix(a,texture(uLF,p/vec3(512.,256.,512.)).rg,wf);
  if(wn>0.){ vec3 p2=wp+n*1.7; vec2 b=texture(uLN,p/128.).rg; vec2 b2=texture(uLN,p2/128.).rg*.8; a=mix(a,max(b,b2),wn); }
  a.x=max(a.x,.16); // freshly broken faces: never pitch black before the volume is rebuilt
  return a;
}
vec3 shade(vec3 alb, vec3 n, vec3 wp, float rough, float spec, float ao, float glow, float trans, out float vdist){
  vec3 v=uCam-wp; float vd=length(v); v/=vd; vdist=vd;
  vec2 vl=volLight(wp,n); float sky=vl.x, lan=vl.y;
  float sh=shadowAt(wp,n,vd);
  float ndl=dot(n,uL);
  vec3 col=vec3(0.);
  float skyv=sky*sky*(.25+.75*sky);
  vec3 amb=mix(uGnd*.6,uSkyZ*.72+uSkyH*.28,n.y*.5+.5)*skyv*1.12;
  col+=alb*amb*ao*1.05;
  col+=alb*uLC*max(ndl,0.)*sh*mix(1.,ao,.4);
  if(trans>0.) col+=alb*uLC*max(-ndl,0.)*sh*trans*.8;
  vec3 hv=normalize(uL+v); float r2=max(rough,.03); float sp=pow(max(dot(n,hv),0.),2./(r2*r2*r2+.002)+2.)*(1./(r2*r2+.05))*.05;
  float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);
  col+=uLC*sp*spec*sh*max(ndl,0.)*(.3+fr);
  // sky reflection for glossy stuff
  if(rough<.55){ vec3 rd=reflect(-v,n); col+=skyCol(rd,false)*fr*spec*(1.-rough)*skyv*ao*.8; }
  float l2=lan*lan; col+=alb*uLant*(l2*2.2+lan*.25)*mix(.6,1.,ao);
  for(int i=0;i<32;i++){ if(i>=uNPL) break; vec3 d=uPL[i].xyz-wp; float dd=length(d); float rr=uPL[i].w; if(dd>rr) continue;
    float at=1.-dd/rr; at*=at; float nl=max(dot(n,d/dd),0.)*.85+.15; col+=alb*uPC[i].rgb*at*nl; }
  col+=alb*glow*.75;
  col+=alb*uFlash*.6;
  return col;
}
`;
  // material patterns, all in metres
  const PATS = `
uniform sampler2D uMat;
float bump; vec3 bumpV;
// voronoi: x = distance to nearest edge, y = cell id hash
vec2 vor(vec2 p){ vec2 i=floor(p),f=fract(p); float d1=8.,d2=8.; vec2 id=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=h22(i+g)*.8+.1; vec2 r=g+o-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; }
  return vec2(sqrt(d2)-sqrt(d1),h12(id)); }
void pattern(int pat, int axis, vec3 wp, vec3 n, int ni, vec2 uv, float df, float ck, float fp, inout vec3 c, vec3 c1, vec3 c2, inout float rough, inout float spec, inout float glow, inout float trans){
  float t=uT; bool top=ni==2||ni==3; float y=wp.y;
  if(pat==1||pat==2){ // planks
    bool vert=pat==2&&!top; float along=top? wp.x+wp.z*0.0 : (vert? y: uv.x); float across=top? wp.z: (vert? uv.x: y);
    if(top){ along=wp.x; across=wp.z; }
    float bw=.18; float bi=floor(across/bw); float bf=fract(across/bw);
    float off=h12(vec2(bi,3.))*3.; float seg=floor((along+off)/1.8);
    float g=vn(vec2(along*1.5,across*40.+bi*7.))*.6+vn(vec2(along*6.,across*90.))*.4;
    c=mix(c1,c2,h12(vec2(bi,seg))*.8+g*.4*df); c*=.85+.3*g*df;
    float seam=smoothstep(.06,.0,min(bf,1.-bf))*df; float end=smoothstep(.012,.0,abs(fract((along+off)/1.8)-.5)-.49)*df;
    c*=1.-.45*max(seam,end); bump=-max(seam,end)*.6;
    if(pat==2&&!top){ float nail=smoothstep(.02,.0,length(vec2(fract(uv.x/bw)-.5,(fract(y/.9)-.5)*1.4)*vec2(bw,.9)))*df; c=mix(c,vec3(.12,.1,.09),nail*.8); }
  } else if(pat==3){ // beam
    float g=vn(vec2(uv.x*2.,uv.y*30.))*.5+vn(vec2(uv.y*1.5,uv.x*30.))*.5; c=mix(c1,c2,g); c*=.8+.35*vn(vec2(uv.x*.7,uv.y*.7)+3.);
    float crk=smoothstep(.03,0.,abs(vn(vec2(uv.x*.6,uv.y*12.))-.5))*df*.5; c*=1.-crk; bump=-crk;
  } else if(pat==4){ // plaster
    float tr=vn(uv*vec2(3.,5.))*.6+vn(uv*14.)*.4; c=mix(c1,c2,tr*.8)*(.94+.1*vn(uv*40.)*df);
    float st=smoothstep(.55,.9,vn(vec2(uv.x*2.,y*.6)))*smoothstep(2.5,0.,fract(y/3.)*3.)*.25; c*=1.-st*.6; c=mix(c,c*vec3(.85,.8,.7),smoothstep(.5,.8,vn(uv*.8))*.3);
    bump=(tr-.5)*.3*df;
  } else if(pat==5){ // fitted castle stones
    vec2 q=(top? wp.xz: uv)*vec2(1.6,2.2); vec2 v=vor(q); float j=smoothstep(.02,.12,v.x);
    c=mix(c1,c2,v.y)*(.8+.35*v.y)*(.85+.3*vn(q*6.)*df); c=mix(c*.25,c,j); bump=(j-1.)*1.2+vn(q*9.)*.2*df; rough=.9;
    c*=1.-.15*smoothstep(.6,.9,vn(q*.7+9.));
  } else if(pat==6){ // ashlar
    vec2 q=top? wp.xz: uv; float row=floor(q.y/.42); vec2 b=vec2(q.x/.85+row*.5,q.y/.42); vec2 f=fract(b); vec2 id=floor(b);
    float e=min(min(f.x,1.-f.x)*.85,min(f.y,1.-f.y)*.42); float j=smoothstep(.0,.025,e);
    c=mix(c1,c2,h12(id))*(.88+.2*vn(q*8.)*df); c=mix(c*.45,c,j); bump=(j-1.)*.8+vn(q*20.)*.15*df;
  } else if(pat==7){ // round roof tiles running down the slope
    float acr= axis==0? wp.x: wp.z; float dn= axis==0? wp.z: wp.x;
    float tw=.27; float fa=fract(acr/tw); float tube=sin(fa*3.14159);
    float row=fract((dn+(top?0.:y*.5))/.3); float lap=smoothstep(.0,.25,row);
    c=mix(c1,c2,tube*.7+h12(vec2(floor(acr/tw),floor(dn/.3)))*.3); c*=.55+.45*tube; c*=.7+.3*lap;
    bump=(tube-.5)*1.2; rough=mix(.65,.35,tube); spec=.5;
    vec3 tg= axis==0? vec3(1,0,0): vec3(0,0,1); bumpV=tg*cos(fa*3.14159)*.55*df;
  } else if(pat==8){ // thatch
    float acr= axis==0? wp.x: wp.z; float dn=(axis==0? wp.z: wp.x)+y*.7;
    float s=vn(vec2(acr*60.,dn*3.))*.6+vn(vec2(acr*140.,dn*6.))*.4; float layer=fract(dn/.45);
    c=mix(c2,c1,s)*(.6+.5*smoothstep(.0,.6,layer)); c*=.85+.3*vn(vec2(acr,dn)*.5); bump=(s-.5)*.8*df; rough=1.;
  } else if(pat==9){ // grass
    vec2 q=wp.xz; float b=vn(q*38.)*.55+vn(q*9.)*.45; float pch=fbm(q*.35);
    c=mix(c1,c2,smoothstep(.2,.8,pch)); c*=.65+.6*b*df+.15*(1.-df); c*=.85+.3*vn(q*2.3); c=mix(c,c*vec3(1.15,1.05,.7),smoothstep(.6,.8,vn(q*.9+4.))*.4);
    if(!top){ float bl=vn(vec2(uv.x*50.,y*6.)); c*=.75+.35*bl; }
    bump=(b-.5)*.5*df; trans=.2;
  } else if(pat==10){ // dirt
    vec2 q=top? wp.xz: uv; float m=fbm(q*1.3); c=mix(c1,c2,m); vec2 v=vor(q*9.); float peb=smoothstep(.1,.25,v.x)*step(.75,v.y)*df;
    c=mix(c,c*1.25+vec3(.04),peb*.6); c*=.85+.25*vn(q*30.)*df; bump=peb*.5+(m-.5)*.3;
  } else if(pat==11){ // sand ripples
    vec2 q=top? wp.xz: uv; float r=sin(q.x*9.+vn(q*.8)*6.+q.y*2.); c=mix(c1,c2,r*.5+.5)*(.9+.15*vn(q*50.)*df); bump=r*.25*df;
    float gl=step(.985,h12(floor(q*80.)))*df; spec+=gl*2.; rough=mix(rough,.2,gl);
  } else if(pat==12){ // leaf clusters: many small leaves, dark gaps, light through them
    vec3 q=wp*3.; float a=vn3(q)*.55+vn3(q*2.7)*.45; vec2 lq=(top? wp.xz: uv)*11.+vec2(vn3(wp*7.))*1.5;
    vec2 v=vor(lq); vec2 v2=vor(lq*1.9+7.3); float lf=max(smoothstep(.02,.22,v.x)*step(.25,v.y),smoothstep(.02,.18,v2.x)*step(.4,v2.y));
    lf=mix(.75,lf,df); c=mix(c1,c2,v.y*.6*df+a*.4)*(.6+.55*a); c*=mix(.35,1.05,lf); bump=lf*1.2+a; trans=.7; rough=.75; spec=.25;
  } else if(pat==13){ // shoji: paper + wooden lattice
    vec2 q=top? wp.xz: uv; vec2 g=fract(vec2(q.x/.3,q.y/.25)); float bar=max(smoothstep(.07,.03,min(g.x,1.-g.x)),smoothstep(.08,.04,min(g.y,1.-g.y))); bar=mix(.3,bar,clamp(1.-fp/.03,0.,1.));
    vec3 paper=c1*(.92+.1*vn(q*30.)); c=mix(paper,c2,bar); glow*=(1.-bar)*(.85+.15*vn(q*3.+t*.5)); trans=(1.-bar)*.5; bump=bar*.6;
  } else if(pat==14){ // woven cloth
    vec2 q=(top? wp.xz: uv)*180.; float w=sin(q.x)*sin(q.y); c=mix(c1,c2,vn(q*.02))*(.85+.15*w*df)*(.9+.15*vn(q*.05)); bump=w*.2*df; trans=.15;
  } else if(pat==15){ // metal
    vec2 q=top? wp.xz: uv; float br=vn(vec2(q.x*2.,q.y*200.)); float pat2=smoothstep(.45,.75,fbm(q*2.));
    c=mix(c1,c2,pat2)*(.85+.2*br*df); rough=mix(rough,.85,pat2*.7);
  } else if(pat==16){ // gold leaf
    vec2 q=top? wp.xz: uv; vec2 id=floor(q/.09); c=mix(c1,c2,h12(id)*.6+vn(q*3.)*.4); vec2 f=fract(q/.09); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
    c*=.85+.15*smoothstep(.0,.06,e); rough=.12+h12(id+3.)*.15; spec=1.2;
  } else if(pat==17){ // lacquer
    vec2 q=top? wp.xz: uv; c=mix(c1,c2,vn(q*2.)*.6)*(.95+.05*vn(q*20.)); rough=max(.08,rough-.2); spec=1.;
  } else if(pat==18){ // lava with moving cracks
    vec2 q=wp.xz*.9+vec2(t*.05,t*.03); vec2 v=vor(q); vec2 v2=vor(q*2.3+t*.02);
    float cr=smoothstep(.12,.0,v.x)+smoothstep(.08,.0,v2.x)*.6; float pul=.7+.3*sin(t*1.7+v.y*20.);
    c=mix(c1*(.6+.4*vn(q*4.)),c2,clamp(cr,0.,1.)); glow=glow*clamp(cr*pul,0.,1.2)+.08; rough=.95; spec=.1;
  } else if(pat==19){ // ice
    vec2 q=top? wp.xz: uv; vec2 v=vor(q*1.5); c=mix(c1,c2,vn(q*3.)*.7)*(1.-.25*smoothstep(.04,.0,v.x)*df); rough=.06; spec=1.;
  } else if(pat==20){ // rock strata
    float wy=y+fbm(wp.xz*.25+uv*.1)*2.2; float band=fract(wy/1.3); float s=vn(vec2(uv.x*.6,wy*3.));
    c=mix(c1,c2,smoothstep(.2,.8,s))*(.75+.3*smoothstep(.0,.1,band)*smoothstep(1.,.85,band)); c*=.85+.25*vn(uv*12.)*df;
    vec2 v=vor(uv*vec2(1.2,.9)+y*.1); float crk=smoothstep(.06,.0,v.x)*.5*df; c*=1.-crk; bump=(s-.5)*.8-crk;
    if(top){ c=mix(c,c*vec3(.85,.95,.7),smoothstep(.5,.8,vn(wp.xz*.6))*.4); }
  } else if(pat==21){ // tatami with borders
    vec2 q=wp.xz; vec2 f=fract(q/vec2(1.8,.9)); float bd=step(min(f.y,1.-f.y)*.9,.035); float wv=sin(q.y*220.)*.5+.5;
    c=mix(mix(c1,c2,wv*.5+vn(q*4.)*.3),vec3(.12,.12,.1),bd); bump=wv*.15*df;
  } else if(pat==22){ // bark
    float a=atan(n.x,n.z); vec2 q=vec2(uv.x*6.,y*.9); float f=vn(vec2(q.x,q.y))*.6+vn(vec2(q.x*3.,q.y*2.))*.4;
    c=mix(c2,c1,f)*(.65+.5*f); bump=(f-.5)*1.6;
  } else if(pat==23){ // bamboo rings
    float r=fract(y/.45); float ring=smoothstep(.04,.0,abs(r-.5)-.46); c=mix(c1,c2,vn(vec2(uv.x*8.,y*.5))*.6)*(1.-.35*ring); bump=ring; rough=.4;
  } else if(pat==24){ c=c1; rough=.05; spec=1.;
  } else if(pat==25){ // snow sparkle
    vec2 q=top? wp.xz: uv; c=mix(c1,c2,vn(q*2.)); float g=step(.992,h13(floor(wp*90.)))*df; spec+=g*8.; rough=mix(.6,.1,g); bump=(vn(q*6.)-.5)*.3;
  } else if(pat==26){ // cobbles
    vec2 q=(top? wp.xz: uv)*4.5; vec2 v=vor(q); float j=smoothstep(.0,.18,v.x); c=mix(c1,c2,v.y)*(.8+.3*v.y); c=mix(c*.35,c,j); bump=(j-1.)+.2; rough=.85;
  } else if(pat==27){ // embers / charcoal
    vec2 q=(top? wp.xz: uv)*3.; vec2 v=vor(q); float cr=smoothstep(.12,.0,v.x); float fl=.6+.4*vn(vec2(t*2.,v.y*20.));
    c=mix(c1,c2,cr*step(.01,glow)); glow=glow*cr*fl; rough=.95;
  } else if(pat==28){ // lantern paper / fire with a hot core
    vec3 cc=fract(wp*4.)-.5; float core=1.-smoothstep(.0,.7,length(cc.xz)*1.4); float rib=smoothstep(.06,.0,abs(fract(y*12.)-.5)-.44);
    float fl=.8+.2*vn(vec2(t*6.,floor(wp.x*4.)+floor(wp.z*4.)*7.));
    c=mix(c1,c2,core); glow=glow*(.45+1.1*core*core)*fl*(1.-rib*.6); trans=.5;
  } else if(pat==30){ // skin
    trans=.25; rough=.6;
  } else if(pat==31){ // hair
    vec2 q=top? wp.xz: uv; float s=vn(vec2(q.x*120.,q.y*8.)); c*= .75+.4*s; rough=.5; spec=.5;
  } else if(pat==32){ // raked gravel
    vec2 q=wp.xz; float r=sin(q.y*40.+sin(q.x*.4)*2.); c=mix(c2,c1,r*.5+.5)*(.9+.15*h12(floor(q*60.))*df); bump=r*.4*df;
  } else if(pat==33){ // wooden shingles
    float acr= axis==0? wp.x: wp.z; float dn=(axis==0? wp.z: wp.x)+y*.5; float row=floor(dn/.12); float sx=fract(acr/.16+h12(vec2(row,1.))*7.);
    float e=smoothstep(.0,.08,min(sx,1.-sx)); float lap=fract(dn/.12); c=mix(c1,c2,h12(vec2(floor(acr/.16+h12(vec2(row,1.))*7.),row)))*(.6+.4*e)*(.65+.35*lap); bump=(e-1.)*.5;
  } else if(pat==34){ // falling water
    vec2 q=vec2(top? wp.x+wp.z: uv.x, y); float s=vn(vec2(q.x*7.,q.y*.7+t*7.))*.6+vn(vec2(q.x*19.,q.y*1.4+t*11.))*.4;
    c=mix(c1*.75,c2,smoothstep(.3,.8,s)); glow=.12+s*.1; rough=.25; spec=.8; bump=(s-.5)*.8;
  } else if(pat==35){ // crops in rows
    vec2 q=wp.xz; float row=sin(q.x*9.); c=mix(c1,c2,vn(q*3.))*(.65+.4*smoothstep(-.4,.8,row))*(.85+.3*vn(q*40.)*df); bump=row*.4; trans=.3;
  } else if(pat==29){ c=c1; rough=.05; spec=1.;
  } else { vec2 q=top? wp.xz: uv; c=mix(c1,c2,vn(q*2.)*.5)*(.92+.12*vn(q*16.)*df); }
}
`;
  // ---------- terrain / object vertex + fragment ----------
  const VS_T = HEAD + `
layout(location=0) in uvec2 aV;
uniform mat4 uVP; uniform vec3 uO; uniform float uCs; uniform float uY0;
out vec3 vW; flat out vec4 vAO; out vec2 vUV; flat out ivec2 vM; out float vFd;
const vec3 NT[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
const ivec3 DR[6]=ivec3[6](ivec3(0,1,2),ivec3(0,2,1),ivec3(1,2,0),ivec3(1,0,2),ivec3(2,0,1),ivec3(2,1,0));
void main(){
  uint a=aV.x, b=aV.y;
  vec3 p=vec3(float(a&63u),float((a>>12)&4095u),float((a>>6)&63u));
  int n=int((a>>24)&7u); int c=int((a>>27)&3u);
  vec3 wp=uO+p*uCs;
  ivec3 dr=DR[n]; vec3 tu=vec3(0.),tv=vec3(0.); tu[dr.y]=1.; tv[dr.z]=1.;
  vec2 cu=vec2(c==1||c==2?1.:0.,c>=2?1.:0.); vUV=cu;
  wp+=(tu*(cu.x*2.-1.)+tv*(cu.y*2.-1.))*.0015*uCs*4.;
  uint ao=(b>>8)&255u; vAO=vec4(float(ao&3u),float((ao>>2)&3u),float((ao>>4)&3u),float((ao>>6)&3u))/3.;
  vM=ivec2(int(b&255u),n); vW=wp; gl_Position=uVP*vec4(wp,1.);
}`;
  const VS_O = HEAD + `
layout(location=0) in uvec2 aV;
uniform mat4 uVP; uniform mat4 uB[32]; uniform int uNB;
out vec3 vW; flat out vec4 vAO; out vec2 vUV; flat out ivec2 vM; out vec3 vN; out float vFd;
const vec3 NT[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
void main(){
  uint a=aV.x, b=aV.y; vec3 p=vec3(float(a&1023u),float((a>>10)&1023u),float((a>>20)&1023u));
  int n=int((b>>16)&7u); int c=int((b>>19)&3u); int bo=int((b>>21)&31u); if(bo>=uNB) bo=0;
  mat4 m=uB[bo]; vec4 w=m*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(m)*NT[n]);
  vUV=vec2(c==1||c==2?1.:0.,c>=2?1.:0.);
  uint ao=(b>>8)&255u; vAO=vec4(float(ao&3u),float((ao>>2)&3u),float((ao>>4)&3u),float((ao>>6)&3u))/3.;
  vM=ivec2(int(b&255u),n); gl_Position=uVP*w;
}`;
  const FS_SURF = (obj) => HEAD + COMMON + LIGHT + PATS + `
in vec3 vW; flat in vec4 vAO; in vec2 vUV; flat in ivec2 vM; ${obj ? 'in vec3 vN;' : ''}
uniform float uFade; uniform vec3 uTint; uniform float uGlowA; uniform float uFl; uniform float uDis; uniform float uAlpha; uniform float uGhost;
layout(location=0) out vec4 oC;
const vec3 NT[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int i=q.x+q.y*4; const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[i]+.5)/16.; }
void main(){
  float dth=bayer(gl_FragCoord.xy);
  if(uFade<1.&&dth>uFade) discard;
  int mid=vM.x, ni=vM.y;
  ${obj ? 'vec3 n=normalize(vN);' : 'vec3 n=NT[ni];'}
  vec4 m0=texelFetch(uMat,ivec2(mid,0),0), m1=texelFetch(uMat,ivec2(mid,1),0), m2=texelFetch(uMat,ivec2(mid,2),0);
  vec3 c1=m0.rgb, c2=m1.rgb; int pat=int(m0.a+.5); float rough=m1.a, spec=m2.r, glow=m2.g; int axis=int(m2.b+.5);
  vec3 wp=vW; ${obj ? 'vec3 lp=vW;' : 'vec3 lp=vW;'}
  vec3 an=abs(n); vec2 uv= an.x>.5? vec2(lp.z,lp.y): an.y>.5? vec2(lp.x,lp.z): vec2(lp.x,lp.y);
  float fp=length(fwidth(wp)); float df=clamp(1.-fp/.05,0.,1.); float ck=clamp(1.-fp/.4,0.,1.);
  if(uDis>0.){ float dn=vn3(wp*6.); if(dn<uDis) discard; if(dn<uDis+.06) glow+=3.; }
  vec3 c=c1; bump=0.; bumpV=vec3(0.); float trans=0.;
  ${obj ? 'int ni2=ni; if(an.y>.5) ni2=2; else ni2=0;' : 'int ni2=ni;'}
  pattern(pat,axis,wp,n,ni2,uv,df,ck,fp,c,c1,c2,rough,spec,glow,trans);
  // per-cell tone variation, fades with distance so far land does not shimmer
  vec3 cell=floor(wp*4.-n*.5); float hv=h13(cell)-.5; c*=1.+hv*.16*ck;
  c*=uTint;
  // bump to normal
  { vec3 dpx=dFdx(wp),dpy=dFdy(wp); float bx=dFdx(bump),by=dFdy(bump);
    vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); vec3 grad=sign(det)*(bx*r1+by*r2);
    if(abs(det)>1e-9) n=normalize(abs(det)*n-grad*.012*df); n=normalize(n+bumpV*.6); }
  float ao=mix(mix(vAO.x,vAO.y,vUV.x),mix(vAO.w,vAO.z,vUV.x),vUV.y); ao=.2+.8*ao*ao*(3.-2.*ao);
  float vd; vec3 col=shade(c,n,wp,rough,spec,ao,glow+uGlowA,trans,vd);
  col+=uTint*uFl*2.;
  float oa=uAlpha;
  if(uGhost>0.){ float fr=pow(1.-abs(dot(n,normalize(uCam-wp))),2.); col=mix(col,uTint*(.35+2.2*fr),uGhost); oa*=mix(1.,.18+.75*fr,uGhost); }
  col=fogApply(col,wp,false);
  oC=vec4(col,clamp(oa,0.,1.));
}`;
  // depth-only for shadows
  const VS_ST = HEAD + `layout(location=0) in uvec2 aV; uniform mat4 uVP; uniform vec3 uO; uniform float uCs;
void main(){ uint a=aV.x; vec3 p=vec3(float(a&63u),float((a>>12)&4095u),float((a>>6)&63u)); gl_Position=uVP*vec4(uO+p*uCs,1.); }`;
  const VS_SO = HEAD + `layout(location=0) in uvec2 aV; uniform mat4 uVP; uniform mat4 uB[32]; uniform int uNB;
void main(){ uint a=aV.x,b=aV.y; vec3 p=vec3(float(a&1023u),float((a>>10)&1023u),float((a>>20)&1023u)); int bo=int((b>>21)&31u); if(bo>=uNB) bo=0; gl_Position=uVP*(uB[bo]*vec4(p,1.)); }`;
  const FS_S = HEAD + `out vec4 o; void main(){ o=vec4(1.); }`;
  // fullscreen
  const VS_FS = HEAD + `out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,1.,1.); }`;
  const FS_SKY = HEAD + COMMON + `in vec2 vU; uniform mat4 uIVP; out vec4 o;
void main(){ vec4 a=uIVP*vec4(vU*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam); vec3 c=skyCol(d,true);
  // low sun shafts-ish glow + horizon haze
  o=vec4(c,1.); }`;
  // water and glass
  const VS_W = VS_T;
  const FS_W = HEAD + COMMON + LIGHT + `
in vec3 vW; flat in vec4 vAO; in vec2 vUV; flat in ivec2 vM;
uniform sampler2D uSC; uniform sampler2D uSD; uniform vec2 uRes; uniform mat4 uVP; uniform float uNear; uniform float uFar; uniform sampler2D uMat; uniform int uSSR;
out vec4 o;
const vec3 NT[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
float lin(float z){ z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float wav(vec2 p){ float t=uT; return vn(p*.9+vec2(t*.35,t*.2))*.5+vn(p*2.3-vec2(t*.5,-t*.3))*.3+vn(p*5.7+vec2(t*.9,t*.7))*.2; }
void main(){
  int mid=vM.x, ni=vM.y; vec3 n=NT[ni]; vec3 wp=vW;
  vec4 m0=texelFetch(uMat,ivec2(mid,0),0), m1=texelFetch(uMat,ivec2(mid,1),0), m2=texelFetch(uMat,ivec2(mid,2),0);
  int pat=int(m0.a+.5); vec3 c1=m0.rgb, c2=m1.rgb;
  vec2 sc=gl_FragCoord.xy/uRes; float sd=lin(texture(uSD,sc).r); vec3 v=uCam-wp; float vd=length(v); v/=vd;
  float wd=vd; // distance to this surface along the ray
  float thick=max(sd-wd*dot(-v,normalize(-v)),0.);
  bool water=pat==29; float spring=water&&c1.g>.6?1.:0.;
  vec3 N=n;
  if(water&&ni==2){ float e=.08; vec2 p=wp.xz; float h0=wav(p); float hx=wav(p+vec2(e,0)); float hz=wav(p+vec2(0,e));
    float amp=mix(.35,.12,spring)*clamp(1.-vd/200.,.2,1.); N=normalize(vec3(-(hx-h0)/e*amp,1.,-(hz-h0)/e*amp)); }
  else if(water){ N=normalize(n+vec3(0.,vn(wp.xz*3.+uT)*.1,0.)); }
  float fr=.02+.98*pow(1.-max(dot(N,v),0.),5.); if(!water) fr=.06+.94*pow(1.-max(dot(N,v),0.),5.);
  // refraction
  vec2 off=N.xz*.03*clamp(thick,0.,2.)/(1.+vd*.05); vec2 rs=sc+off; float rd=lin(texture(uSD,rs).r); if(rd<wd) rs=sc;
  vec3 refr=texture(uSC,rs).rgb; float th=max(lin(texture(uSD,rs).r)-wd,0.);
  vec2 vl=volLight(wp,n); float sky=vl.x;
  vec3 deep=mix(c1*.25,c2*.6,spring); vec3 amb=(uSkyZ*.5+uSkyH*.5)*(.2+.8*sky)+uLant*vl.y*vl.y*1.5;
  if(water){ float ab=1.-exp(-th*mix(.55,.9,spring)); refr=mix(refr*mix(vec3(.8,.95,.95),vec3(.9,1.,1.),spring),deep*amb,ab); }
  else refr=refr*mix(vec3(1.),c1,.35);
  // reflection: screen-space march then sky
  vec3 R=reflect(-v,N); vec3 refl=skyCol(normalize(vec3(R.x,max(R.y,.02),R.z)),true)*mix(.5,1.,sky);
  if(uSSR>0){ vec3 p=wp; float stp=.4+vd*.02; for(int i=0;i<24;i++){ p+=R*stp; stp*=1.18; vec4 cp=uVP*vec4(p,1.); vec3 q=cp.xyz/cp.w*.5+.5;
      if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||cp.w<0.) break; float sz=lin(texture(uSD,q.xy).r); float pz=cp.w;
      if(pz>sz+.05&&pz-sz<stp*2.5){ float edge=smoothstep(0.,.12,min(min(q.x,1.-q.x),min(q.y,1.-q.y))); refl=mix(refl,texture(uSC,q.xy).rgb,edge); break; } } }
  float sh=shadowAt(wp,n,vd);
  vec3 hv=normalize(uL+v); float gl1=pow(max(dot(N,hv),0.),600.)*25.*clamp(1.-vd/300.,0.,1.)+pow(max(dot(N,hv),0.),90.)*1.5;
  vec3 col=mix(refr,refl,fr)+uLC*gl1*sh*(water?1.:.4);
  if(water){ float fn=vn(wp.xz*5.+uT*.4)*.6+vn(wp.xz*13.-uT*.3)*.4; float foam=smoothstep(.1,0.,th)*smoothstep(.35,.65,fn)+smoothstep(.06,.0,abs(th-.12-.05*sin(uT*1.3+wp.x)))*.5*fn; foam*=step(.5,float(ni==2)); col=mix(col,(uLC*max(uL.y,0.)*sh+amb)*.8,clamp(foam,0.,1.)*.55);
    col+=c2*spring*.08*(1.-fr); }
  for(int i=0;i<32;i++){ if(i>=uNPL) break; vec3 d=uPL[i].xyz-wp; float dd=length(d); if(dd>uPL[i].w) continue; float at=1.-dd/uPL[i].w; col+=uPC[i].rgb*at*at*.25; }
  col=fogApply(col,wp,false);
  o=vec4(col,1.);
}`;
  // post
  const FS_BRIGHT = HEAD + `in vec2 vU; uniform sampler2D uT0; uniform vec2 uPx; out vec4 o;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(uT0,vU+d*uPx).rgb; } c*=.25; float l=dot(c,vec3(.3,.6,.1)); o=vec4(c*smoothstep(.9,3.,l)/max(l,1e-3)*min(l,30.),1.); }`;
  const FS_DOWN = HEAD + `in vec2 vU; uniform sampler2D uT0; uniform vec2 uPx; out vec4 o;
void main(){ vec3 c=texture(uT0,vU).rgb*.5; c+=texture(uT0,vU+vec2(uPx.x,uPx.y)).rgb*.125; c+=texture(uT0,vU+vec2(-uPx.x,uPx.y)).rgb*.125; c+=texture(uT0,vU+vec2(uPx.x,-uPx.y)).rgb*.125; c+=texture(uT0,vU-uPx).rgb*.125; o=vec4(c,1.); }`;
  const FS_UP = HEAD + `in vec2 vU; uniform sampler2D uT0; uniform vec2 uPx; out vec4 o;
void main(){ vec3 c=vec3(0.); c+=texture(uT0,vU+vec2(-uPx.x,0)).rgb; c+=texture(uT0,vU+vec2(uPx.x,0)).rgb; c+=texture(uT0,vU+vec2(0,uPx.y)).rgb; c+=texture(uT0,vU+vec2(0,-uPx.y)).rgb; o=vec4(c*.25,1.); }`;
  const FS_TONE = HEAD + `in vec2 vU; uniform sampler2D uT0; uniform sampler2D uBl; uniform float uExp; uniform float uBlA; uniform vec3 uGr; uniform vec3 uLift; uniform float uSat; uniform float uT; uniform vec2 uRes; uniform sampler2D uDp; uniform vec3 uSunS; uniform vec3 uShC; out vec4 o;
vec3 aces(vec3 x){ const float a=2.51,b=.03,c=2.43,d=.59,e=.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
void main(){ vec3 c=texture(uT0,vU).rgb; c+=texture(uBl,vU).rgb*uBlA;
  if(uSunS.z>0.){ vec2 d=(uSunS.xy-vU)/20.; vec2 p=vU+d*fract(sin(dot(vU*uRes,vec2(12.9,78.2)))*437.5); float acc=0., w=1.;
    for(int i=0;i<20;i++){ acc+=step(.99999,texture(uDp,p).r)*w; w*=.94; p+=d; }
    float fall=1./(1.+length((uSunS.xy-vU)*vec2(uRes.x/uRes.y,1.))*3.); c+=uShC*acc/12.*fall*uSunS.z; }
  c*=uExp*uGr;
  if(isnan(c.r+c.g+c.b)||isinf(c.r+c.g+c.b)) c=vec3(0.); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=aces(c); c=pow(c,vec3(1./2.2)); c+=uLift*(1.-c);
  vec2 q=vU-.5; c*=1.-dot(q,q)*.55;
  c+=(fract(sin(dot(vU*uRes+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  o=vec4(c,dot(c,vec3(.299,.587,.114))); }`;
  const FS_FXAA = HEAD + `in vec2 vU; uniform sampler2D uT0; uniform vec2 uPx; uniform float uSh; out vec4 o;
void main(){ vec4 cM=texture(uT0,vU); float lM=cM.a;
  float lN=texture(uT0,vU+vec2(0,uPx.y)).a, lS=texture(uT0,vU-vec2(0,uPx.y)).a, lE=texture(uT0,vU+vec2(uPx.x,0)).a, lW=texture(uT0,vU-vec2(uPx.x,0)).a;
  float mn=min(lM,min(min(lN,lS),min(lE,lW))), mx=max(lM,max(max(lN,lS),max(lE,lW))); float rng=mx-mn;
  vec3 c=cM.rgb;
  if(rng>max(.04,mx*.12)){ float lNW=texture(uT0,vU+vec2(-uPx.x,uPx.y)).a, lNE=texture(uT0,vU+uPx).a, lSW=texture(uT0,vU-uPx).a, lSE=texture(uT0,vU+vec2(uPx.x,-uPx.y)).a;
    vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE))); float rd=1./(min(abs(dir.x),abs(dir.y))+max((lNW+lNE+lSW+lSE)*.03,.002)); dir=clamp(dir*rd,-8.,8.)*uPx;
    vec3 a=.5*(texture(uT0,vU-dir*.1667).rgb+texture(uT0,vU+dir*.1667).rgb); vec3 b=a*.5+.25*(texture(uT0,vU-dir*.5).rgb+texture(uT0,vU+dir*.5).rgb);
    float lb=dot(b,vec3(.299,.587,.114)); c=(lb<mn||lb>mx)?a:b; }
  else { vec3 bl=(texture(uT0,vU+vec2(0,uPx.y)).rgb+texture(uT0,vU-vec2(0,uPx.y)).rgb+texture(uT0,vU+vec2(uPx.x,0)).rgb+texture(uT0,vU-vec2(uPx.x,0)).rgb)*.25; c=c+(c-bl)*uSh; }
  o=vec4(c,1.); }`;
  // effects: ribbons and shapes
  const VS_RIB = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aC; uniform mat4 uVP; out vec2 vU; out vec4 vC; out vec3 vW;
void main(){ vU=aU; vC=aC; vW=aP; gl_Position=uVP*vec4(aP,1.); }`;
  const FS_RIB = HEAD + COMMON + `in vec2 vU; in vec4 vC; in vec3 vW; uniform int uK; uniform sampler2D uSD; uniform vec2 uRes; uniform float uNear; uniform float uFar; out vec4 o;
float lin(float z){ z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){ float a=1.-abs(vU.y*2.-1.); float core=pow(a,3.); vec3 c=vC.rgb; float al=vC.a;
  if(uK==1){ c=mix(c,vec3(1.),core)*(1.+core*4.); al*=smoothstep(0.,.5,a); }
  else if(uK==2){ float s=vn(vec2(vU.x*4.-uT*6.,vU.y*3.)); c=mix(c,vec3(1.),smoothstep(.5,.9,s)*.6+core*.3); al*=smoothstep(0.,.35,a)*(.6+.4*s); }
  else if(uK==3){ float s=fract(vU.x*3.-uT*2.); c*=1.+core*2.+smoothstep(.95,1.,s)*3.; al*=smoothstep(0.,.4,a); }
  else if(uK==4){ float s=vn(vec2(vU.x*6.-uT*4.,vU.y*4.)); al*=smoothstep(0.,.6,a)*smoothstep(.3,.8,s)*.6; c=mix(c,vec3(1.),.3); }
  else if(uK==5){ float s=vn(vec2(vU.x*5.-uT*7.,vU.y*5.)); c=mix(c,vec3(1.,.9,.6),core)*(1.+core*3.)*(.7+.6*s); al*=smoothstep(.0,.6,a*s+core*.5); }
  else { c*=1.+core; al*=smoothstep(0.,.5,a); }
  float sd=lin(texture(uSD,gl_FragCoord.xy/uRes).r); float vd=length(vW-uCam); al*=clamp((sd-vd)*2.,0.,1.);
  o=vec4(c*al,al); if(isnan(o.r+o.g+o.b+o.a)||isinf(o.r+o.g+o.b+o.a)) o=vec4(0.); o=clamp(o,vec4(0.),vec4(40.)); }`;
  const VS_SH = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform mat4 uM; out vec3 vW; out vec3 vN; out vec3 vL;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vL=aP; vN=normalize(mat3(uM)*aN); gl_Position=uVP*w; }`;
  const FS_SH = HEAD + COMMON + `in vec3 vW; in vec3 vN; in vec3 vL; uniform vec4 uC; uniform int uK; uniform float uTk; uniform sampler2D uSD; uniform sampler2D uSC; uniform vec2 uRes; uniform float uNear; uniform float uFar; out vec4 o;
float lin(float z){ z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){ vec3 v=normalize(uCam-vW); vec3 n=normalize(vN); float fr=1.-abs(dot(n,v)); vec3 c=uC.rgb; float a=uC.a;
  float sd=lin(texture(uSD,gl_FragCoord.xy/uRes).r); float vd=length(vW-uCam); float soft=clamp((sd-vd)*1.5,0.,1.); float inter=smoothstep(.6,0.,abs(sd-vd));
  if(uK==1){ a*=pow(max(fr,0.),1.5)+inter*.8; c*=1.5+fr*2.; }
  else if(uK==2){ float f=clamp(fr,0.,1.); float rim=pow(f,5.); float sh=vn3(vL*2.2+vec3(0.,uT*.35,uT*.2)); float band=smoothstep(.62,.78,sh)*smoothstep(.95,.78,sh);
        vec3 rc=mix(c,vec3(1.),.55)*(1.6+rim*5.); float ra=a*(rim*1.1+pow(f,3.)*.06+band*.06*f+inter*.5);
    o=vec4(rc*ra,ra); o=clamp(o,vec4(0.),vec4(40.)); o*=soft; return; }
  else if(uK==3){ vec2 sc=gl_FragCoord.xy/uRes; float w=vn(vL.xy*8.+uT*3.); vec3 bg=texture(uSC,sc+(w-.5)*.02*a).rgb; o=vec4(bg*0.+c*.05*a,.0); o=vec4(bg,1.)*a*.0; c=bg*1.02; a=a*.5*soft; o=vec4(c*a,a); return; }
  else if(uK==4){ float w=vn(vec2(atan(vL.x,vL.z)*3.,vL.y*4.-uT*4.)); a*=(pow(max(fr,0.),1.2)*.8+.2)*(.6+.5*w); c=mix(c,vec3(1.),pow(max(fr,0.),3.)*.6); }
  else if(uK==5){ a*=pow(max(fr,0.),1.)*.8+.2; c*=1.4+fr*3.; }
  else if(uK==6){ float w=vn(vec2(atan(vL.x,vL.z)*4.+uT*6.,vL.y*3.)); a*=smoothstep(.35,.8,w)*(fr*.7+.3); }
  else { a*=.4+.6*fr; }
  a*=soft; o=vec4(c*a,a); if(isnan(o.r+o.g+o.b+o.a)||isinf(o.r+o.g+o.b+o.a)) o=vec4(0.); o=clamp(o,vec4(0.),vec4(40.)); }`;

  const VS_GR = HEAD + COMMON + `layout(location=0) in vec2 aB; layout(location=1) in vec4 aI;
uniform mat4 uVP; out vec3 vW; out float vT; flat out int vMt; out vec3 vN; out float vH;
void main(){ float s=fract(aI.w); int mt=int(aI.w); float h1=h12(aI.xz*7.31), h2=h12(aI.zx*3.17+.5);
  float d=length(aI.xyz-uCam); float fade=smoothstep(36.,24.,d);
  float thin=step(h13(aI.xyz*3.1),clamp(1.3-d/30.,.25,1.)); float ht=(.1+.26*h1*h1)*fade*thin; float wd=.03+.025*h2; float an=h2*6.283;
  vec3 side=vec3(cos(an),0.,sin(an)); vec3 face=vec3(-side.z,0.,side.x);
  float t=aB.y; vec2 w=uWind*(.5+.5*sin(uT*1.7+aI.x*.6+aI.z*.4))*.22+vec2(sin(uT*3.1+h1*9.),cos(uT*2.7+h2*9.))*.04+vec2(cos(an*3.),sin(an*3.))*.08;
  vec3 p=aI.xyz+side*aB.x*wd*(1.-t*.85)+vec3(w.x,0.,w.y)*t*t*ht*2.5+vec3(0.,t*ht,0.);
  vW=p; vT=t; vMt=mt; vN=normalize(face+vec3(0.,.9,0.)); vH=h1; gl_Position=uVP*vec4(p,1.); }`;
  const FS_GR = HEAD + COMMON + LIGHT + `uniform sampler2D uMat; in vec3 vW; in float vT; flat in int vMt; in vec3 vN; in float vH; out vec4 o;
void main(){ vec3 c1=texelFetch(uMat,ivec2(vMt,0),0).rgb, c2=texelFetch(uMat,ivec2(vMt,1),0).rgb;
  vec3 c=mix(c1,c2,vH)*mix(.35,1.25,vT*vT)*(.8+.4*h12(vW.xz*13.)); c=mix(c,c*vec3(1.3,1.1,.55),smoothstep(.6,.95,vH)*vT*.8);
  vec3 n=normalize(gl_FrontFacing?vN:vec3(-vN.x,vN.y,-vN.z)); float vd; vec3 col=shade(c,n,vW,.8,.15,mix(.45,1.,vT),0.,.6,vd);
  o=vec4(fogApply(col,vW,false),1.); }`;
  const GRASSM = new Uint8Array(256);
  // ---------------- GL helpers ----------------
  const progs = {};
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); const lines = src.split('\n'); const m = /0:(\d+)/.exec(log); console.error('shader error', log, m ? lines.slice(+m[1] - 3, +m[1] + 2).join('\n') : ''); } return s; };
  const prog = (name, vs, fs) => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link ' + name, gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return progs[name] = { p, u };
  };
  const tex2D = (w, h, ifmt, fmt, type, filt = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, data = null) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
  };
  const fbo = (col, dep) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (col) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0); if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); return f; };

  let bladeVB = null;
  let IB = null, ibQuads = 0, matTex, shTex, shFb = [], shSize = 0, LN, LF, lOk = 0;
  const RT = {}; let hdrFmt;
  const ensureIB = q => {
    if (q <= ibQuads) return; let n = 1 << 14; while (n < q) n <<= 1; const a = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) { const v = i * 4, o = i * 6; a[o] = v; a[o + 1] = v + 1; a[o + 2] = v + 2; a[o + 3] = v; a[o + 4] = v + 2; a[o + 5] = v + 3; }
    if (!IB) IB = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, IB); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); ibQuads = n;
    for (const nd of nodes) { const g = nd.gpu; if (g) { if (g.vo) { gl.bindVertexArray(g.vo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, IB); } if (g.vc) { gl.bindVertexArray(g.vc); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, IB); } } }
    for (const h of meshes) { gl.bindVertexArray(h.va); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, IB); }
    gl.bindVertexArray(null);
  };
  const mkVA = (data, n) => {
    const va = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 8), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 2, gl.UNSIGNED_INT, 8, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, IB); gl.bindVertexArray(null); return { va, b };
  };
  const meshes = new Set();

  const buildMatTex = () => {
    const n = 256, d = new Float32Array(n * 4 * 4);
    for (let i = 1; i < K.MATS.length; i++) { const m = K.MATS[i]; if (!m) continue;
      d.set([m.c[0] ** 2.2, m.c[1] ** 2.2, m.c[2] ** 2.2, m.pat], i * 4); d.set([m.c2[0] ** 2.2, m.c2[1] ** 2.2, m.c2[2] ** 2.2, m.rough], (n + i) * 4);
      d.set([m.spec, m.glow, m.axis, m.clear ? 1 : 0], (2 * n + i) * 4); }
    if (!matTex) matTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, matTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 4, 0, gl.RGBA, gl.FLOAT, d);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); G._nm = K.MATS.length;
  };
  const vol = (sx, sy, sz) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); const d0 = new Uint8Array(sx * sy * sz * 2); for (let i = 0; i < d0.length; i += 2) d0[i] = 255; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, sx, sy, sz, 0, gl.RG, gl.UNSIGNED_BYTE, d0);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v); return t; };
  const makeShadow = size => {
    if (shSize === size) return; if (shTex) { gl.deleteTexture(shTex); shFb.forEach(f => gl.deleteFramebuffer(f)); }
    shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, shTex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, size, size, 3);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    shFb = [0, 1, 2].map(l => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, shTex, 0, l); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return f; });
    shSize = size; shDirty = [1, 1, 1];
  };
  let shDirty = [1, 1, 1];
  const makeRT = () => {
    for (const k in RT) { const r = RT[k]; if (r.t) gl.deleteTexture(r.t); if (r.d) gl.deleteTexture(r.d); if (r.f) gl.deleteFramebuffer(r.f); }
    const hdr = (w, h) => tex2D(w, h, hdrFmt.i, gl.RGBA, hdrFmt.t);
    const dep = (w, h) => tex2D(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    const mk = (k, w, h, withDepth, ldr) => { const t = ldr ? tex2D(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE) : hdr(w, h), d = withDepth ? dep(w, h) : null; RT[k] = { t, d, f: fbo(t, d), w, h }; };
    mk('main', IW, IH, true); mk('copy', IW, IH, true); mk('ldr', IW, IH, false, true);
    let w = IW >> 1, h = IH >> 1; for (let i = 0; i < 5; i++) { mk('b' + i, Math.max(1, w), Math.max(1, h)); w >>= 1; h >>= 1; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  // ---------------- public: init / resize / quality ----------------
  G.init = cv => {
    canvas = cv; gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 not available'); G.gl = gl;
    const cbf = gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    hdrFmt = cbf ? { i: gl.RGBA16F, t: gl.HALF_FLOAT } : { i: gl.RGBA8, t: gl.UNSIGNED_BYTE };
    tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); tqOn = !!tq;
    prog('t', VS_T, FS_SURF(false)); prog('o', VS_O, FS_SURF(true)); prog('st', VS_ST, FS_S); prog('so', VS_SO, FS_S); prog('sky', VS_FS, FS_SKY); prog('w', VS_W, FS_W);
    prog('br', VS_FS, FS_BRIGHT); prog('dn', VS_FS, FS_DOWN); prog('up', VS_FS, FS_UP); prog('tone', VS_FS, FS_TONE); prog('fxaa', VS_FS, FS_FXAA); prog('rib', VS_RIB, FS_RIB); prog('gr', VS_GR, FS_GR);
    for (const n of ['grass', 'grassD', 'grassDry', 'moss']) if (K.M[n]) GRASSM[K.M[n]] = 1;
    bladeVB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bladeVB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, .33, 1, .33, -1, .66, 1, .66, 0, 1]), gl.STATIC_DRAW); prog('shp', VS_SH, FS_SH);
    ensureIB(1 << 16); buildMatTex(); LN = vol(128, 128, 128); LF = vol(128, 64, 128); makeShadow(QL[Q].sh);
    G.emptyVA = gl.createVertexArray();
    ribBuf = gl.createBuffer(); ribVA = gl.createVertexArray(); gl.bindVertexArray(ribVA); gl.bindBuffer(gl.ARRAY_BUFFER, ribBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);
    gl.bindVertexArray(null); buildShapes();
    if (K.fx && K.fx._init) K.fx._init(gl, G);
    G.resize(); return G;
  };
  G.resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), cw = canvas.clientWidth || window.innerWidth, ch = canvas.clientHeight || window.innerHeight;
    W = Math.max(1, Math.round(cw * dpr)); H = Math.max(1, Math.round(ch * dpr)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ql = QL[Q]; let s = K.clamp(scale, ql.smin, ql.smax); if (dpr < 1.5) s = Math.min(1, s * 1.5); const iw = Math.max(64, Math.round(W * s)), ih = Math.max(64, Math.round(H * s));
    if (iw !== IW || ih !== IH || !RT.main) { IW = iw; IH = ih; makeRT(); }
  };
  G.quality = q => { if (q === undefined) return Q; Q = K.clamp(q | 0, 0, 3); scale = QL[Q].smax; if (gl) { makeShadow(QL[Q].sh); G.resize(); } return Q; };
  G.setScale = s => { scale = s; G.resize(); };

  // ---------------- columns ----------------
  G.uploadColumn = (node, data) => {
    if (!gl) return; G.freeColumn(node); const no = data.no ?? (data.o ? data.o.length >> 3 : 0), nc = data.nc ?? (data.c ? data.c.length >> 3 : 0);
    const q = Math.max(no, nc); ensureIB(q); const g = { no, nc, vo: null, vc: null, bo: null, bc: null };
    if (no) { const r = mkVA(data.o, no); g.vo = r.va; g.bo = r.b; } if (nc) { const r = mkVA(data.c, nc); g.vc = r.va; g.bc = r.b; }
    if (node.lod === 0 && no) { const sp = grassSpots(node, data.o, no); if (sp) { g.ng = sp.length >> 2; g.vg = gl.createVertexArray(); g.bg = gl.createBuffer(); gl.bindVertexArray(g.vg); gl.bindBuffer(gl.ARRAY_BUFFER, bladeVB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.bg); gl.bufferData(gl.ARRAY_BUFFER, sp, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null); } }
    node.gpu = g; nodes.add(node);
  };
  // blade spots from +y level-0 quads of grassy materials: 2 blades per 0.25 m cell
  let spotBuf = new Float32Array(4 * 8192);
  const grassSpots = (node, o, no) => {
    let k = 0; const ox = node.cx * 8, oz = node.cz * 8;
    for (let q = 0; q < no; q++) { const b = q * 8, a0 = o[b], m = o[b + 1] & 255; if (((a0 >>> 24) & 7) !== 2 || !GRASSM[m]) continue;
      let x0 = 99, x1 = -1, z0 = 99, z1 = -1; const y = ((a0 >>> 12) & 4095) * .25;
      for (let c = 0; c < 4; c++) { const a = o[b + c * 2], x = a & 63, z = (a >>> 6) & 63; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) for (let i = 0; i < 4; i++) { if (k + 4 > spotBuf.length) { const t = new Float32Array(spotBuf.length * 2); t.set(spotBuf); spotBuf = t; }
        const wx = ox + x * .25, wz = oz + z * .25, h = K.h3(node.cx * 32 + x, i, node.cz * 32 + z, 5), h2 = K.h3(node.cx * 32 + x, i + 7, node.cz * 32 + z, 9);
        spotBuf[k++] = wx + h * .25; spotBuf[k++] = y; spotBuf[k++] = wz + h2 * .25; spotBuf[k++] = m + h * .99; } }
    return k ? spotBuf.slice(0, k) : null;
  };
  G.freeColumn = node => { const g = node.gpu; if (!g || !gl) return; if (g.vo) { gl.deleteVertexArray(g.vo); gl.deleteBuffer(g.bo); } if (g.vc) { gl.deleteVertexArray(g.vc); gl.deleteBuffer(g.bc); } if (g.vg) { gl.deleteVertexArray(g.vg); gl.deleteBuffer(g.bg); } node.gpu = null; nodes.delete(node); };

  // ---------------- objects ----------------
  G.mesh = d => { const no = d.no ?? d.o.length >> 3, nc = d.nc ?? (d.c ? d.c.length >> 3 : 0), n = no + nc; ensureIB(n); const all = new Uint32Array(n * 8); all.set(d.o.subarray(0, no * 8)); if (nc) all.set(d.c.subarray(0, nc * 8), no * 8);
    const r = mkVA(all, n); const h = { va: r.va, b: r.b, n }; meshes.add(h); return h; };
  G.freeMesh = h => { if (!h || !meshes.has(h)) return; gl.deleteVertexArray(h.va); gl.deleteBuffer(h.b); meshes.delete(h); };
  G.body = (h, m, opt) => { if (h) objQ.push({ h, b: m, nb: 1, opt: opt || {} }); };
  G.rig = (h, bones, opt) => { if (h) objQ.push({ h, b: bones, nb: Math.min(32, bones.length >> 4), opt: opt || {} }); };
  G.light = (x, y, z, r, g, b, radius) => { dynL.push([x, y, z, radius || 8, r, g, b]); };
  G.shake = (s, t) => { shakeS = Math.max(shakeS, s); shakeT = Math.max(shakeT, t); };

  // ---------------- light volumes ----------------
  const lwin = [null, null];
  G.lightWindow = (level, x, y, z) => { lwin[level] = [x, y, z]; };
  G.lightUpload = (level, x, y, z, sx, sy, sz, rg) => {
    if (!gl) return; const T = level ? LF : LN, S = level ? [128, 64, 128] : [128, 128, 128]; gl.bindTexture(gl.TEXTURE_3D, T); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    x = ((x % S[0]) + S[0]) % S[0]; y = ((y % S[1]) + S[1]) % S[1]; z = ((z % S[2]) + S[2]) % S[2];
    if (x + sx <= S[0] && y + sy <= S[1] && z + sz <= S[2]) gl.texSubImage3D(gl.TEXTURE_3D, 0, x, y, z, sx, sy, sz, gl.RG, gl.UNSIGNED_BYTE, rg);
    else { // split across the wrap
      const seg = (p, s, n) => p + s <= n ? [[p, 0, s]] : [[p, 0, n - p], [0, n - p, s - (n - p)]];
      for (const [px, ox, wx] of seg(x, sx, S[0])) for (const [py, oy, wy] of seg(y, sy, S[1])) for (const [pz, oz, wz] of seg(z, sz, S[2])) {
        const b = new Uint8Array(wx * wy * wz * 2);
        for (let k = 0; k < wz; k++) for (let j = 0; j < wy; j++) { const src = ((oz + k) * sy + (oy + j)) * sx + ox; b.set(rg.subarray(src * 2, (src + wx) * 2), ((k * wy + j) * wx) * 2); }
        gl.texSubImage3D(gl.TEXTURE_3D, 0, px, py, pz, wx, wy, wz, gl.RG, gl.UNSIGNED_BYTE, b);
      }
    }
    lOk = 1;
  };

  // ---------------- ribbons and shapes ----------------
  let ribBuf, ribVA; const SHP = {};
  const KIND_R = { smooth: 0, electric: 1, water: 2, gold: 3, wind: 4, fire: 5 }, KIND_S = { shock: 1, shield: 2, heat: 3, water: 4, gold: 5, wind: 6 };
  G.ribbon = (pts, col, o = {}) => { if (pts && pts.length > 1) ribQ.push({ pts, col: col || [1, 1, 1, 1], kind: KIND_R[o.kind] || 0, add: o.add ?? (o.kind === 'electric' || o.kind === 'fire' || o.kind === 'gold') }); };
  G.shape = (kind, m, col, o = {}) => { if (SHP[kind]) shpQ.push({ kind, m, col: col || [1, 1, 1, .5], k: KIND_S[o.kind] || 0, t: o.t || 0 }); };
  const buildShapes = () => {
    const mk = (pos, nor, idx) => { const va = gl.createVertexArray(); gl.bindVertexArray(va); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      const d = new Float32Array(pos.length * 2); for (let i = 0; i < pos.length / 3; i++) { d.set(pos.slice(i * 3, i * 3 + 3), i * 6); d.set(nor.slice(i * 3, i * 3 + 3), i * 6 + 3); }
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null); return { va, n: idx.length }; };
    const grid = (nu, nv, f) => { const P = [], N = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const r = f(i / nu, j / nv); P.push(...r[0]); N.push(...r[1]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); } return mk(P, N, I); };
    const T = Math.PI * 2;
    SHP.sphere = grid(32, 16, (u, v) => { const th = u * T, ph = v * Math.PI, p = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; return [p, p]; });
    SHP.ring = grid(48, 8, (u, v) => { const th = u * T, ph = v * T, R = 1, r = .08, c = [Math.cos(th), 0, Math.sin(th)], n = [Math.cos(ph) * c[0], Math.sin(ph), Math.cos(ph) * c[2]]; return [[c[0] * R + n[0] * r, n[1] * r, c[2] * R + n[2] * r], n]; });
    SHP.cone = grid(32, 4, (u, v) => { const th = u * T, r = 1 - v; return [[Math.cos(th) * r, v, Math.sin(th) * r], norm([Math.cos(th), .7, Math.sin(th)])]; });
    SHP.tube = grid(32, 6, (u, v) => { const th = u * T; return [[Math.cos(th), v, Math.sin(th)], [Math.cos(th), 0, Math.sin(th)]]; });
    SHP.disc = grid(32, 4, (u, v) => { const th = u * T; return [[Math.cos(th) * v, 0, Math.sin(th) * v], [0, 1, 0]]; });
  };

  // ---------------- frame state ----------------
  const VP = new Float32Array(16), IVP = new Float32Array(16), VIEW = new Float32Array(16), PROJ = new Float32Array(16);
  const shM = [new Float32Array(16), new Float32Array(16), new Float32Array(16)], shSplit = [14, 48, 170], shTx = [0, 0, 0];
  let camP = [0, 70, 0], near = 0.12, far = 3000, fr = { sun: [0, 1, 0], moon: [0, -1, 0], L: [0, 1, 0], LC: [1, 1, 1], skyZ: [.2, .4, .8], skyH: [.6, .7, .8], gnd: [.2, .2, .15], night: 0, exp: 1, lant: [1, .6, .3], fog: .002, gr: [1, 1, 1], lift: [0, 0, 0], sat: 1 };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // key frames over the day: [hour, skyZenith, skyHorizon, sunColour*intensity, exposure, grade, saturation]
  const KEYS = [
    [0, [.004, .006, .016], [.012, .016, .03], [.0, .0, .0], 3.0, [.85, .95, 1.15], .82],
    [5, [.01, .014, .035], [.05, .045, .06], [.0, .0, .0], 2.6, [.95, .95, 1.1], .85],
    [6, [.08, .12, .25], [.75, .45, .3], [1.6, .6, .25], 1.7, [1.08, .98, .92], 1],
    [7.5, [.17, .3, .6], [.66, .66, .68], [2.2, 1.7, 1.2], .9, [1.02, 1, .98], 1.02],
    [10, [.16, .33, .74], [.52, .65, .82], [2.7, 2.55, 2.3], .66, [1, 1, 1.01], 1.06],
    [14, [.15, .32, .72], [.52, .65, .82], [2.7, 2.56, 2.33], .66, [1, 1, 1.01], 1.06],
    [16.5, [.14, .26, .55], [.66, .62, .56], [2.5, 2.0, 1.4], .74, [1.02, 1, .97], 1.06],
    [17.6, [.09, .15, .36], [.82, .55, .38], [2.3, 1.35, .62], .82, [1.02, .98, .97], 1.06],
    [18.3, [.04, .06, .15], [.42, .24, .2], [.6, .22, .1], 1.7, [1.0, .96, 1.0], 1],
    [19.2, [.008, .012, .035], [.06, .045, .06], [.0, .0, .0], 3.0, [.9, .95, 1.1], .9],
    [24, [.004, .006, .016], [.012, .016, .03], [.0, .0, .0], 3.0, [.85, .95, 1.15], .82]];
  const sunAt = h => { const a = (h - 6) / 12 * Math.PI; return norm([Math.cos(a) * .9, Math.sin(a) * .88, .35 + Math.sin(a) * .25]); };
  const setupFrame = () => {
    const h = ((env.time % 24) + 24) % 24; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = K.smooth(0, 1, (h - a[0]) / (b[0] - a[0]));
    fr.skyZ = lerp3(a[1], b[1], t); fr.skyH = lerp3(a[2], b[2], t); const sc = lerp3(a[3], b[3], t); fr.exp = K.lerp(a[4], b[4], t); fr.gr = lerp3(a[5], b[5], t); fr.sat = K.lerp(a[6], b[6], t);
    fr.sun = sunAt(h); fr.moon = norm([-fr.sun[0], -fr.sun[1] * .9 + .15, -fr.sun[2] + .2]);
    const day = K.smooth(-0.06, 0.04, fr.sun[1]); fr.night = 1 - K.smooth(-0.2, 0.02, fr.sun[1]);
    if (day > 0.01) { fr.L = fr.sun[1] > 0.06 ? fr.sun : norm([fr.sun[0], 0.06, fr.sun[2]]); fr.LC = sc.map(v => v * day); }
    else { fr.L = fr.moon[1] > .1 ? fr.moon : norm([fr.moon[0], .1, fr.moon[2]]); const m = K.smooth(0, .2, fr.moon[1]) * fr.night; fr.LC = [.05 * m, .075 * m, .13 * m]; }
    fr.gnd = [fr.skyH[0] * .35 + .02 * fr.LC[0], fr.skyH[1] * .3 + .015 * fr.LC[1], fr.skyH[2] * .2 + .01 * fr.LC[2]];
    fr.lant = [1.0 + fr.night * .35, .55 + fr.night * .17, .22 + fr.night * .05];
    fr.fog = 0.0012 * (env.fog ?? 1) * (1 + fr.night * .3);
    fr.lift = [.012 * fr.night * .5, .014 * fr.night * .5, .03 * fr.night * .5];
  };
  const setCommon = P => {
    const u = P.u, g = gl;
    if (u.uCam) g.uniform3fv(u.uCam, camP); if (u.uL) g.uniform3fv(u.uL, fr.L); if (u.uLC) g.uniform3fv(u.uLC, fr.LC); if (u.uSun) g.uniform3fv(u.uSun, fr.sun); if (u.uMoon) g.uniform3fv(u.uMoon, fr.moon);
    if (u.uSkyZ) g.uniform3fv(u.uSkyZ, fr.skyZ); if (u.uSkyH) g.uniform3fv(u.uSkyH, fr.skyH); if (u.uGnd) g.uniform3fv(u.uGnd, fr.gnd); if (u.uT) g.uniform1f(u.uT, G.time);
    if (u.uNight) g.uniform1f(u.uNight, fr.night); if (u.uFogD) g.uniform1f(u.uFogD, fr.fog); if (u.uLant) g.uniform3fv(u.uLant, fr.lant); if (u.uFlash) g.uniform1f(u.uFlash, env.flash || 0);
    if (u.uWind) g.uniform2fv(u.uWind, env.wind || [1, 0]); if (u.uVP) g.uniformMatrix4fv(u.uVP, false, VP);
    if (u.uShadow) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D_ARRAY, shTex); g.uniform1i(u.uShadow, 1); g.uniformMatrix4fv(u.uShM, false, shMall); g.uniform3fv(u.uShS, shSplit); g.uniform1i(u.uNC, QL[Q].casc); g.uniform1fv(u.uShTx, shTx); }
    if (u.uLN) { g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_3D, LN); g.uniform1i(u.uLN, 2); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_3D, LF); g.uniform1i(u.uLF, 3);
      g.uniform3fv(u.uLNc, lwin[0] ? [lwin[0][0] + 64, lwin[0][1] + 64, lwin[0][2] + 64] : camP); g.uniform3fv(u.uLFc, lwin[1] ? [lwin[1][0] + 256, lwin[1][1] + 128, lwin[1][2] + 256] : camP); g.uniform1f(u.uLOk, lOk); }
    if (u.uMat) { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, matTex); g.uniform1i(u.uMat, 0); }
    if (u.uPL) { g.uniform4fv(u.uPL, plA); g.uniform4fv(u.uPC, pcA); g.uniform1i(u.uNPL, nPL); }
  };
  const shMall = new Float32Array(48), plA = new Float32Array(128), pcA = new Float32Array(128); let nPL = 0;

  // frustum planes from VP
  const planes = new Float32Array(24);
  const extractPlanes = (m, out) => { const r = (i, a, b, c, d) => { const l = Math.hypot(a, b, c); out[i * 4] = a / l; out[i * 4 + 1] = b / l; out[i * 4 + 2] = c / l; out[i * 4 + 3] = d / l; };
    for (let i = 0; i < 3; i++) { r(i * 2, m[3] + m[i], m[7] + m[4 + i], m[11] + m[8 + i], m[15] + m[12 + i]); r(i * 2 + 1, m[3] - m[i], m[7] - m[4 + i], m[11] - m[8 + i], m[15] - m[12 + i]); } };
  const boxIn = (pl, mn, mx, np = 6) => { for (let i = 0; i < np; i++) { const a = pl[i * 4], b = pl[i * 4 + 1], c = pl[i * 4 + 2], d = pl[i * 4 + 3];
    if (a * (a > 0 ? mx[0] : mn[0]) + b * (b > 0 ? mx[1] : mn[1]) + c * (c > 0 ? mx[2] : mn[2]) + d < 0) return false; } return true; };
  const shPl = [new Float32Array(24), new Float32Array(24), new Float32Array(24)];

  const nodeU = (P, nd) => { const s = (1 << nd.lod) * 0.25; gl.uniform3f(P.u.uO, nd.cx * 32 * s, 0, nd.cz * 32 * s); gl.uniform1f(P.u.uCs, s); };

  // ---------------- render ----------------
  G.time = 0; let lastT = 0, fpsAcc = 0, fpsN = 0, msAvg = 16, frameMs = [];
  let qPending = [];
  G.render = (cam, dt = 1 / 60) => {
    if (!gl) return; const t0 = performance.now(); frame++; G.time += dt; if (G._nm !== K.MATS.length) buildMatTex();
    // dynamic resolution from the GPU timer when present, else frame time
    if (tqOn) { while (qPending.length && gl.getQueryParameter(qPending[0], gl.QUERY_RESULT_AVAILABLE)) { const q = qPending.shift(); if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) gpuMs = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); } }
    const ft = tqOn && gpuMs > 0 ? gpuMs : dt * 1000; msAvg = msAvg * .93 + ft * .07;
    if (G.autoScale !== false && frame % 20 === 0) { const ql = QL[Q]; const hi = tqOn && gpuMs > 0 ? 11.5 : 19.5, lo = tqOn && gpuMs > 0 ? 8.5 : 17.4; if (msAvg > hi && scale > ql.smin) { scale = Math.max(ql.smin, scale - .04); G.resize(); } else if (msAvg < lo && scale < ql.smax) { scale = Math.min(ql.smax, scale + .025); G.resize(); } }
    else if (frame === 1) G.resize();
    let qy = null; if (tqOn && qPending.length < 4) { qy = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, qy); }
    setupFrame();
    // camera
    const yaw = cam.yaw || 0, pitch = cam.pitch || 0; let p = cam.p.slice();
    if (shakeT > 0) { shakeT -= dt; const s = shakeS * Math.min(1, shakeT * 3); p = [p[0] + (Math.random() - .5) * s * .3, p[1] + (Math.random() - .5) * s * .3, p[2] + (Math.random() - .5) * s * .3]; if (shakeT <= 0) shakeS = 0; }
    camP = p; const fw = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    M4.look(p, [p[0] + fw[0], p[1] + fw[1], p[2] + fw[2]], [0, 1, 0], VIEW);
    { const roll = cam.roll || (K.cam && K.cam.roll) || 0; if (roll) { const c = Math.cos(roll), s = Math.sin(roll), R = new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); VIEW.set(mul(R, VIEW)); } } const fov = cam.fov || 1.05, asp = IW / IH;
    M4.persp(fov, asp, near, far, PROJ); mul(PROJ, VIEW, VP); M4.inv(VP, IVP); extractPlanes(VP, planes);
    // dynamic lights: nearest 32
    dynL.sort((a, b) => ((a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2 + (a[2] - p[2]) ** 2) - ((b[0] - p[0]) ** 2 + (b[1] - p[1]) ** 2 + (b[2] - p[2]) ** 2)); nPL = Math.min(32, dynL.length);
    for (let i = 0; i < nPL; i++) { const l = dynL[i]; plA.set([l[0], l[1], l[2], l[3]], i * 4); pcA.set([l[4], l[5], l[6], 0], i * 4); }
    // visible columns, front to back
    const vis = [], vd = n => { const cx = (n.min[0] + n.max[0]) / 2 - p[0], cy = (n.min[1] + n.max[1]) / 2 - p[1], cz = (n.min[2] + n.max[2]) / 2 - p[2]; return cx * cx + cy * cy + cz * cz; };
    const src = (K.world && K.world.leaves) || nodes; G._src = src;
    for (const n of src) { if (!n || !n.gpu || n.hidden || (n.fade ?? 1) <= 0) continue; if (n.min && !boxIn(planes, n.min, n.max)) continue; n._d = n.min ? vd(n) : 0; vis.push(n); }
    vis.sort((a, b) => a._d - b._d);
    let draws = 0, quads = 0;
    // ---- shadows ----
    const LCsum = fr.LC[0] + fr.LC[1] + fr.LC[2];
    if (LCsum > 0.001) {
      const L = fr.L, up = Math.abs(L[1]) > .99 ? [1, 0, 0] : [0, 1, 0], nc = QL[Q].casc;
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2.5);
      for (let c = 0; c < nc; c++) {
        const every = c === 0 ? 1 : c === 1 ? 2 : 4; const need = shDirty[c] || (frame + c) % every === 0; const R = shSplit[c] * 1.05 + 2;
        const ctr = [p[0] + fw[0] * shSplit[c] * .45, p[1] + fw[1] * shSplit[c] * .45, p[2] + fw[2] * shSplit[c] * .45];
        const lv = M4.look([0, 0, 0], [-L[0], -L[1], -L[2]], up); const tx = 2 * R / shSize; shTx[c] = tx;
        // snap the centre to texels in light space
        const lc = xf(lv, ctr[0], ctr[1], ctr[2]); lc[0] = Math.round(lc[0] / tx) * tx; lc[1] = Math.round(lc[1] / tx) * tx;
        const pr = M4.ortho(lc[0] - R, lc[0] + R, lc[1] - R, lc[1] + R, -lc[2] - 600, -lc[2] + 400); const m = mul(pr, lv);
        if (!need) continue; shDirty[c] = 0; shM[c].set(m); shMall.set(m, c * 16); extractPlanes(m, shPl[c]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shFb[c]); gl.viewport(0, 0, shSize, shSize); gl.clear(gl.DEPTH_BUFFER_BIT);
        const P = progs.st; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, m);
        for (const n of src) { const g = n && n.gpu; if (!g || !g.vo || n.hidden || (n.fade ?? 1) < .5) continue; if (n.min && !boxIn(shPl[c], n.min, n.max, 4)) continue; if (c === 0 && n.lod > 1) continue;
          nodeU(P, n); gl.bindVertexArray(g.vo); gl.drawElements(gl.TRIANGLES, g.no * 6, gl.UNSIGNED_INT, 0); draws++; }
        const PO = progs.so; gl.useProgram(PO.p); gl.uniformMatrix4fv(PO.u.uVP, false, m);
        for (const o of objQ) { if (o.opt.alpha !== undefined && o.opt.alpha < .3) continue; gl.uniformMatrix4fv(PO.u.uB, false, o.b.subarray ? o.b.subarray(0, o.nb * 16) : o.b); gl.uniform1i(PO.u.uNB, o.nb); gl.bindVertexArray(o.h.va); gl.drawElements(gl.TRIANGLES, o.h.n * 6, gl.UNSIGNED_INT, 0); draws++; }
        if (K.fx && K.fx._shadow) K.fx._shadow(m);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // ---- main pass ----
    const rt = RT.main; gl.bindFramebuffer(gl.FRAMEBUFFER, rt.f); gl.viewport(0, 0, IW, IH);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    let P = progs.t; gl.useProgram(P.p); setCommon(P); gl.uniform3f(P.u.uTint, 1, 1, 1); gl.uniform1f(P.u.uGlowA, 0); gl.uniform1f(P.u.uFl, 0); gl.uniform1f(P.u.uDis, 0); gl.uniform1f(P.u.uAlpha, 1); gl.uniform1f(P.u.uGhost, 0);
    let lastFade = -1;
    for (const n of vis) { const g = n.gpu; if (!g.vo) continue; const f = n.fade ?? 1; if (f !== lastFade) { gl.uniform1f(P.u.uFade, f); lastFade = f; } nodeU(P, n); gl.bindVertexArray(g.vo); gl.drawElements(gl.TRIANGLES, g.no * 6, gl.UNSIGNED_INT, 0); draws++; quads += g.no; }
    // objects
    P = progs.o; gl.useProgram(P.p); setCommon(P);
    const seeQ = [];
    const drawObj = o => { const op = o.opt, tn = op.tint || [1, 1, 1]; gl.uniform3fv(P.u.uTint, tn); gl.uniform1f(P.u.uGlowA, op.glow || 0); gl.uniform1f(P.u.uFl, op.flash || 0); gl.uniform1f(P.u.uDis, op.dissolve || 0);
      gl.uniform1f(P.u.uAlpha, op.alpha ?? 1); gl.uniform1f(P.u.uGhost, op.ghost ? 1 : 0); gl.uniform1f(P.u.uFade, 1);
      gl.uniformMatrix4fv(P.u.uB, false, o.b.subarray ? o.b.subarray(0, o.nb * 16) : o.b); gl.uniform1i(P.u.uNB, o.nb); gl.bindVertexArray(o.h.va); gl.drawElements(gl.TRIANGLES, o.h.n * 6, gl.UNSIGNED_INT, 0); draws++; quads += o.h.n; };
    for (const o of objQ) { const op = o.opt; if ((op.alpha !== undefined && op.alpha < .999) || op.ghost) { if ((op.alpha ?? 1) > .003) seeQ.push(o); continue; } drawObj(o); }
    if (K.fx && K.fx._opaque) K.fx._opaque(VP, setCommon);
    if (Q > 0 && G.grass !== false) { P = progs.gr; gl.useProgram(P.p); setCommon(P); gl.disable(gl.CULL_FACE); let ng = 0;
      for (const n of vis) { const g = n.gpu; if (!g.vg || n._d > 45 * 45 || (n.fade ?? 1) < 1) continue; gl.bindVertexArray(g.vg); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 7, g.ng); draws++; ng += g.ng; }
      stats.blades = ng; gl.enable(gl.CULL_FACE); }
    // sky
    gl.disable(gl.CULL_FACE); gl.depthMask(false); P = progs.sky; gl.useProgram(P.p); setCommon(P); gl.uniformMatrix4fv(P.u.uIVP, false, IVP); gl.bindVertexArray(G.emptyVA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    // copy scene colour + depth for water, soft particles
    const cp = RT.copy; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cp.f);
    gl.blitFramebuffer(0, 0, IW, IH, 0, 0, IW, IH, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.f);
    // water / glass
    P = progs.w; gl.useProgram(P.p); setCommon(P); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, cp.t); gl.uniform1i(P.u.uSC, 4); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, cp.d); gl.uniform1i(P.u.uSD, 5);
    gl.uniform2f(P.u.uRes, IW, IH); gl.uniform1f(P.u.uNear, near); gl.uniform1f(P.u.uFar, far); gl.uniform1i(P.u.uSSR, QL[Q].ssr);
    for (const n of vis) { const g = n.gpu; if (!g.vc) continue; nodeU(P, n); gl.bindVertexArray(g.vc); gl.drawElements(gl.TRIANGLES, g.nc * 6, gl.UNSIGNED_INT, 0); draws++; quads += g.nc; }
    // see-through bodies: depth pre-pass so each body shows only its front, then a real blended pass
    if (seeQ.length) { P = progs.o; gl.useProgram(P.p); setCommon(P); seeQ.sort((a, b) => { const A = a.b, B = b.b; return ((B[12] - p[0]) ** 2 + (B[14] - p[2]) ** 2) - ((A[12] - p[0]) ** 2 + (A[14] - p[2]) ** 2); });
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      for (const o of seeQ) { gl.colorMask(false, false, false, false); gl.depthMask(true); drawObj(o); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); drawObj(o); }
      gl.depthMask(true); gl.disable(gl.BLEND); }
    // transparent effects
    gl.enable(gl.BLEND); gl.depthMask(false);
    const fxCtx = { VP, IW, IH, near, far, depth: cp.d, color: cp.t, cam: p, setCommon, fr, view: VIEW };
    if (K.fx && K.fx._draw) K.fx._draw(fxCtx);
    drawShapes(); drawRibbons();
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (qy) { gl.endQuery(tq.TIME_ELAPSED_EXT); qPending.push(qy); }
    // ---- post ----
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(G.emptyVA);
    const fs = (P, tgt, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, tgt); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const bloom = QL[Q].bloom;
    if (bloom) {
      P = progs.br; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.t); gl.uniform1i(P.u.uT0, 0); gl.uniform2f(P.u.uPx, .5 / IW, .5 / IH); fs(P, RT.b0.f, RT.b0.w, RT.b0.h);
      P = progs.dn; gl.useProgram(P.p); gl.uniform1i(P.u.uT0, 0);
      for (let i = 1; i < 5; i++) { const s = RT['b' + (i - 1)], d = RT['b' + i]; gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(P.u.uPx, 1 / s.w, 1 / s.h); fs(P, d.f, d.w, d.h); }
      P = progs.up; gl.useProgram(P.p); gl.uniform1i(P.u.uT0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = 4; i > 0; i--) { const s = RT['b' + i], d = RT['b' + (i - 1)]; gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(P.u.uPx, 1 / s.w, 1 / s.h); fs(P, d.f, d.w, d.h); }
      gl.disable(gl.BLEND);
    }
    P = progs.tone; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.t); gl.uniform1i(P.u.uT0, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RT.b0.t); gl.uniform1i(P.u.uBl, 1);
    gl.uniform1f(P.u.uExp, fr.exp * (G.exposure || 1)); gl.uniform1f(P.u.uBlA, bloom ? .08 : 0); gl.uniform3fv(P.u.uGr, fr.gr); gl.uniform3fv(P.u.uLift, fr.lift); gl.uniform1f(P.u.uSat, fr.sat); gl.uniform1f(P.u.uT, frame % 64); gl.uniform2f(P.u.uRes, IW, IH);
    { const sv = [p[0] + fr.sun[0] * 1000, p[1] + fr.sun[1] * 1000, p[2] + fr.sun[2] * 1000], cp4 = [VP[0] * sv[0] + VP[4] * sv[1] + VP[8] * sv[2] + VP[12], VP[1] * sv[0] + VP[5] * sv[1] + VP[9] * sv[2] + VP[13], VP[3] * sv[0] + VP[7] * sv[1] + VP[11] * sv[2] + VP[15]];
      let k = Q >= 2 && cp4[2] > 0 ? K.smooth(.45, .08, fr.sun[1]) * K.smooth(-.06, .03, fr.sun[1]) : 0; const sx = cp4[0] / cp4[2] * .5 + .5, sy = cp4[1] / cp4[2] * .5 + .5; k *= K.smooth(1.6, .6, Math.max(Math.abs(sx - .5), Math.abs(sy - .5)) * 2);
      gl.uniform3f(P.u.uSunS, sx, sy, k); gl.uniform3f(P.u.uShC, fr.LC[0] * .22, fr.LC[1] * .2, fr.LC[2] * .17); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, RT.copy.d); gl.uniform1i(P.u.uDp, 2); }
    fs(P, RT.ldr.f, IW, IH);
    P = progs.fxaa; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.ldr.t); gl.uniform1i(P.u.uT0, 0); gl.uniform2f(P.u.uPx, 1 / IW, 1 / IH); gl.uniform1f(P.u.uSh, .35 * (W / IW > 1.2 ? 1 : .5));
    fs(P, null, W, H);
    // bookkeeping
    objQ = []; dynL = []; ribQ = []; shpQ = []; gl.bindVertexArray(null);
    const cpu = performance.now() - t0; stats.cpu = stats.cpu * .9 + cpu * .1; stats.draws = draws; stats.quads = quads; stats.tris = quads * 2; stats.scale = +(IW / W).toFixed(2); stats.gpu = gpuMs; stats.ms = msAvg;
    fpsAcc += dt; fpsN++; if (fpsAcc > .5) { stats.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  };

  // ---------------- effects drawing ----------------
  let ribData = new Float32Array(9 * 4096);
  const drawRibbons = () => {
    if (!ribQ.length) return; const P = progs.rib; gl.useProgram(P.p); setCommon(P); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, RT.copy.d); gl.uniform1i(P.u.uSD, 5);
    gl.uniform2f(P.u.uRes, IW, IH); gl.uniform1f(P.u.uNear, near); gl.uniform1f(P.u.uFar, far); gl.disable(gl.CULL_FACE); gl.bindVertexArray(ribVA); gl.bindBuffer(gl.ARRAY_BUFFER, ribBuf);
    for (const r of ribQ) {
      let pts = r.pts; if (r.kind === 1) { // electric: jitter every frame
        const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], seg = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.6));
          for (let s = 0; s < seg; s++) { const t = s / seg, j = (i === 0 && s === 0) ? 0 : 0.35; out.push([a[0] + (b[0] - a[0]) * t + (Math.random() - .5) * j, a[1] + (b[1] - a[1]) * t + (Math.random() - .5) * j, a[2] + (b[2] - a[2]) * t + (Math.random() - .5) * j, a[3] + (b[3] - a[3]) * t]); } }
        out.push(pts[pts.length - 1]); pts = out; }
      const n = pts.length; if (ribData.length < n * 18) ribData = new Float32Array(n * 36); let k = 0; let len = 0;
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], q = pts[i]; const tg = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); const tc = norm([camP[0] - q[0], camP[1] - q[1], camP[2] - q[2]]);
        const sd = norm(V3.cross(tg, tc)), w = (q[3] || .2) * .5; if (i) len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2]);
        const fade = Math.min(1, i / 2, (n - 1 - i) / 2 + .3);
        for (const s of [-1, 1]) { ribData[k++] = q[0] + sd[0] * w * s; ribData[k++] = q[1] + sd[1] * w * s; ribData[k++] = q[2] + sd[2] * w * s; ribData[k++] = len; ribData[k++] = s * .5 + .5; ribData[k++] = r.col[0]; ribData[k++] = r.col[1]; ribData[k++] = r.col[2]; ribData[k++] = (r.col[3] ?? 1) * fade; } }
      gl.bufferData(gl.ARRAY_BUFFER, ribData.subarray(0, k), gl.STREAM_DRAW); gl.uniform1i(P.u.uK, r.kind);
      if (r.add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
    }
    gl.enable(gl.CULL_FACE);
  };
  const drawShapes = () => {
    if (!shpQ.length) return; const P = progs.shp; gl.useProgram(P.p); setCommon(P); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, RT.copy.d); gl.uniform1i(P.u.uSD, 5); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, RT.copy.t); gl.uniform1i(P.u.uSC, 4);
    gl.uniform2f(P.u.uRes, IW, IH); gl.uniform1f(P.u.uNear, near); gl.uniform1f(P.u.uFar, far); gl.disable(gl.CULL_FACE);
    for (const s of shpQ) { const g = SHP[s.kind]; gl.uniformMatrix4fv(P.u.uM, false, s.m); gl.uniform4fv(P.u.uC, s.col); gl.uniform1i(P.u.uK, s.k); gl.uniform1f(P.u.uTk, s.t);
      gl.blendFunc(gl.ONE, s.k === 1 || s.k === 5 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(g.va); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); }
    gl.enable(gl.CULL_FACE);
  };
  G._progs = progs; G._prog = (n, v, f) => prog(n, v, f); G._GLSL = { HEAD, COMMON, LIGHT };
  G.camPos = () => camP;
}
