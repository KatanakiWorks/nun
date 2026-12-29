// La roue du Ramadan : une lampe par jour de jeûne, la lune du jour choisi au centre, et sa lumière sur la coupole.
// Un seul calque WebGL pour toute l'app. Il ne travaille que lorsque la roue tourne ou s'allume, puis se fige.
const FS = `precision highp float;
uniform vec2 r,c;uniform vec3 a,b,h;uniform float R,on,sel,ro,ph,cl,dx,L,ch,PR,SO,N,t,vie,nu,lua,lub;
float n(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,m=.5;for(int i=0;i<5;i++){s+=m*v(p);p=mat2(1.6,1.2,-1.2,1.6)*p;m*=.5;}return s;}
float e8(vec2 p){p=abs(p);return min(max(p.x,p.y),(p.x+p.y)*.7071);}
float aj(vec2 p,float w){vec2 q=fract(p)-.5;float d=e8(q)-.3535;float s=smoothstep(.016,.016+w,abs(d));float e=e8(mat2(.9239,.3827,-.3827,.9239)*q)-.185;s*=mix(1.,smoothstep(.012,.012+w,abs(e)),step(d,0.));vec2 z=fract(p+.5)-.5;return s*mix(1.,smoothstep(.010,.010+w,abs(e8(z)-.12)),step(0.,d));}
float bas3(vec2 p){float s=.5*v(p);p=mat2(1.6,1.2,-1.2,1.6)*p;s+=.25*v(p);p=mat2(1.6,1.2,-1.2,1.6)*p;return s+.125*v(p)+.045;}
float lu(float k){return k<15.5?mod(floor(lua/exp2(k-1.)+.001),2.):mod(floor(lub/exp2(k-16.)+.001),2.);}
float tr(float d,float w){return 1.-smoothstep(w*.35,w*1.15,abs(d));}
void main(){
  float u=min(r.x,r.y),px=1.4/u/R,st=6.28318/N;
  vec2 p=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y),q=(p-c*r)/u/R;float l=length(q),y=p.y/r.y,th=atan(q.x,-q.y),f=th+ro;
  float g=nu>.5?.5:bas3(q*2.4+3.137);
  vec3 o=mix(b,a,smoothstep(.1,1.9,l))*(.72+.55*g)+h*exp(-pow((y-ch)*3.4,2.))*(.8+.4*g);
  // Lumière reçue de toutes les lampes : l'angle avance par rotation, sans cosinus dans la boucle.
  float hal=0.,lum=0.,perle=0.;vec3 pc=vec3(0.);vec2 ro1=vec2(cos(st),sin(st)),cs=vec2(cos(f-st),sin(f-st))*l;
  for(int i=0;i<30;i++){float lit=on-float(i);if(lit<=0.)break;lit=min(lit,1.);
    float D2=dot(cs-vec2(.68,0.),cs-vec2(.68,0.)),aa=1./(1.+17.*D2);aa*=aa;hal+=lit*(.27*aa+.62*aa*aa*aa);lum+=lit*exp(-D2*2.6);
    cs=vec2(cs.x*ro1.x+cs.y*ro1.y,cs.y*ro1.x-cs.x*ro1.y);}
  {vec2 d=q+vec2(0.,.68);float D2=dot(d,d),aa=1./(1.+17.*D2);aa*=aa;hal+=1.3*clamp(on-sel+1.,0.,1.)*(.27*aa+.62*aa*aa*aa);}
  float fl=smoothstep(1.02,2.6,l),mot=1.,ex=smoothstep(1.03,1.16,l);
  if(ex>0.)mot=aj(vec2(th+ro*.25,log(max(l,.02)))*20./6.28318+vec2(.5,.31),.05+.20*fl);
  if(nu>.5){mot=aj(p/r.x*3.+.31,.16);ex=1.;lum=9.;l=1.35;}
  if(cl<.5)o+=vec3(1.,.47,.18)*mot*ex*(.20+.80*clamp(lum*.085,0.,1.25))*exp(-(l-1.)*1.15)*(.85+.4*g)*PR;else o*=mix(vec3(1.),vec3(.80,.66,.50),(1.-mot)*ex*exp(-(l-1.)*.8)*.85);
  if(nu>.5){gl_FragColor=vec4(pow(1.-exp(-o*1.6),vec3(1./2.2)),1.);return;}
  vec2 gq=q*17.+vec2(0.,t*.05),gi=floor(gq);
  o+=vec3(1.,.70,.38)*step(.955,n(gi+5.))*(1.-smoothstep(.02,.09,length(fract(gq)-.5+(vec2(n(gi+1.),n(gi+2.))-.5)*.6)))*(.25+.9*n(gi+8.))*smoothstep(.95,1.2,l)*exp(-(l-1.)*1.1)*(1.-cl);
  if(l<1.09){
  // Le plateau : un verre sombre, plus creux vers le bord, qui prend la lumière des lampes.
  float dans=1.-smoothstep(1.-px,1.+px,l);
  o*=mix(1.,.52+.40*smoothstep(1.,.35,l),dans*(1.-cl));o+=vec3(.9,.42,.18)*.016*dans*(1.-cl)*smoothstep(.6,-1.,q.y);
  o*=1.+lum*.09*(1.-cl);o+=vec3(1.,.40,.13)*(hal*.24*(1.-cl*.8)+lum*.010*(1.-cl));
  // Dentelle et chaînes, en retrait.
  float ar=abs(cos(f*N*.5)),fil=.55*tr(l-(1.050+.024*pow(abs(cos(f*N)),.6)),px);fil=max(fil,.55*tr(l-(.425+.030*pow(ar,.6)),px));
  fil=max(fil,.34*tr((fract(f/st)-.5)*st*l,px)*step(.46,l)*step(l,.94));fil=max(fil,.8*tr(l-.405,px));
  o=mix(o,mix(vec3(1.,.60,.28)*(.20+min(hal,1.4)*.6),vec3(.45,.16,.05),cl),fil*.62);
  // Les lampes : seules les trois plus proches comptent en chaque point.
  float kf=floor(f/st+.5);vec3 la=vec3(0.);float ma=0.;
  for(int j=-1;j<2;j++){float k0=kf+float(j),k=mod(k0-.5,N)+.5,da=f-k0*st,lit=clamp(on-k+1.,0.,1.),plein=step(.999,lit);
    float e=max(0.,1.-abs(mod(k-sel+N*1.5,N)-N*.5)),imp=dx*step(20.5,k)*mod(k,2.);e*=1.-cl*.6;
    float r0=.475-.012*e,r1=.845+.085*e,x=l*sin(da),s=(l*cos(da)-r0)/(r1-r0);if(s<.01||s>.99)continue;
    float w=.074*pow(s,.86)*pow(1.-s,.70)*(1.+.62*s)*1.22*(1.+.24*e),d=abs(x)-w,m=1.-smoothstep(-px*.6,px*.6,d),bord=1.-smoothstep(px*.5,px*2.4,abs(d)),xx=clamp(x/max(w,.001),-1.,1.);
    float vac=vie*(.5*sin(t*2.1+k*2.4)+.5*sin(t*3.7+k*1.3)),verre=1.-xx*xx;
    // flamme : une goutte claire, pointe vers le dehors
    float fs=(s-.42-.02*vac)/(.30+.03*vac),fw=.34*pow(max(0.,1.-fs*fs),.75)*(1.-.45*fs),fla=plein*(1.-smoothstep(fw*.35,fw+.02,abs(xx)))*step(abs(fs),1.);
    float chaud=exp(-xx*xx*1.7)*exp(-pow((s-.46)/.30,2.));
    vec3 pl=vec3(.50,.115,.020)*(.35+.75*verre)+vec3(1.,.36,.075)*chaud*(1.15+.7*e+.12*vac)+vec3(1.,.80,.46)*fla*(1.9+1.5*e);
    if(cl>.5)pl=vec3(.66,.20,.045)*(.75+.5*verre)+vec3(1.,.58,.2)*chaud*.75+vec3(1.,.9,.6)*fla*.5;
    float niv=smoothstep(lit+px*2.,lit-px*2.,s)*step(.002,lit)*(1.-plein),men=exp(-pow((s-lit)/.018,2.))*step(.002,lit)*(1.-plein);
    float ref=exp(-pow((xx+.50)*4.2,2.))*smoothstep(.15,.45,s)*smoothstep(.96,.62,s);
    vec3 vi=o*.45+vec3(.85,.42,.18)*(.020*verre+.095*ref)+vec3(1.,.58,.26)*bord*(.24+.75*imp+.5*e);
    vi=mix(vi,vec3(.62,.16,.030)*(.4+.8*verre)+vec3(1.,.42,.10)*chaud*.9,niv)+vec3(1.,.74,.36)*men*verre*1.5;
    vec3 cc=mix(vi,pl+vec3(1.,.74,.40)*(ref*.20+bord*.40)*(1.-cl),plein);float mm=max(m,bord*.7);
    la=mix(la,cc,step(ma,mm));ma=max(ma,mm);}
  o=mix(o,la,ma);
  // La monture en laiton, et dedans le chemin déjà parcouru.
  float jan=abs(l-1.),mo=1.-smoothstep(.026-px*.5,.026+px*.5,jan);
  if(mo>0.){float bi=(l-1.)/.026,ecl=.30+.70*pow(.5+.5*cos(th*2.+1.1),3.)+.5*min(hal,1.);
    vec3 me=mix(vec3(.17,.065,.026),vec3(.98,.60,.29),clamp(.55-.75*bi*q.y/max(l,.1),0.,1.)*ecl*.62)*(.8+.35*v(vec2(f*70.,l*30.)));me+=vec3(1.,.74,.42)*tr(jan-.0245,px)*.34*ecl;if(cl>.5)me=mix(vec3(.62,.34,.15),vec3(.86,.60,.32),clamp(.5-bi*.5,0.,1.));
    float av=mod(f-st*.5,6.28318)/st,ou=1.-smoothstep(.0085-px*.5,.0085+px*.5,jan),fait=1.-smoothstep(on-.02,on+.02,av);
    me=mix(me,mix(me*.28,mix(vec3(1.,.62,.26)*1.55,vec3(.58,.17,.04),cl),fait),ou);o=mix(o,me,mo);}
  }
  {float av=mod(f-st*.5,6.28318)/st,tete=exp(-pow((av-on)*st/.05,2.)-pow((l-1.)/.05,2.))*step(.01,on)*step(on,N-.01);o+=vec3(1.,.60,.26)*tete*.75*(1.-cl);}
  if(l<1.09){
  vec2 qs=vec2(sin(f-st*.5)*l,cos(f-st*.5)*l-1.);float noe=1.-smoothstep(.030-px,.030+px,e8(qs));o=mix(o,mix(vec3(1.,.66,.33)*.75,vec3(.5,.18,.05),cl)*mix(1.,.25,smoothstep(.013,.013+px,e8(qs))*smoothstep(.026,.026-px,e8(qs))),noe);
  // Les perles : pleines quand le juz du jour est lu.
  {float k0=floor(f/st+.5),k=mod(k0-.5,N)+.5,da=f-k0*st,e=max(0.,1.-abs(mod(k-sel+N*1.5,N)-N*.5)),L1=lu(k),rp=.895+.075*e,pd=length(vec2(l*cos(da)-rp,l*sin(da))),pr=.0125+.0035*e,vide=smoothstep(pr-px*2.4,pr-px*1.2,pd);
    perle=1.-smoothstep(pr-px*.5,pr+px*.5,pd);pc=mix(mix(vec3(.10,.04,.02),vec3(.95,.55,.26),vide),vec3(1.,.80,.46)*1.8,L1);if(cl>.5)pc=mix(vec3(.93,.80,.62),vec3(.55,.18,.05),max(vide,L1));
    o+=vec3(1.,.5,.18)*L1*exp(-pd*pd*900.)*.22*(1.-cl);o=mix(o,pc,perle);}
  }
  // La lune
  float mr=.31;vec2 e=q/mr;float ll=length(e),z=sqrt(max(0.,1.-dot(e,e))),M=1.-smoothstep(1.-px*3.,1.+px*3.,ll),pl=.5-.5*cos(ph);
  if(cl<.5)o+=vec3(1.,.72,.42)*exp(-max(ll-1.,0.)*3.0)*.17*pl*(1.-M);
  if(M>0.){if(cl<.5){float lt=pow(clamp((e.x*sin(ph)-z*cos(ph))*1.5,0.,1.),.62),mer=smoothstep(.40,.66,fb(e*1.35+vec2(4.2,8.))),cra=bas3(e*7.+2.);
    vec3 lu2=vec3(1.,.80,.54)*(1.02-.46*mer+.46*(cra-.45))*(.72+.36*z);
    o=mix(o,o*.20+vec3(.02,.013,.01)*(.4+cra)+lu2*lt*(1.2+.8*(1.-pl)),M);}
  else{float cs=M*smoothstep(.98,1.02,length(e-vec2(-.36,0.))/.86);o=mix(o,vec3(.64,.19,.045)*(.8+.5*g)+vec3(1.,.5,.2)*.18,cs);}}
  float som=L>.5?smoothstep(.55,-.1,p.x/r.x)*.55:smoothstep(SO-.12,SO+.24,y)*.86;o*=1.-som*(1.-cl);o*=1.-.35*smoothstep(.14,0.,y)*(1.-cl);
  o=pow(1.-exp(-o*1.6),vec3(1./2.2))+(n(gl_FragCoord.xy)-.5)*.02;gl_FragColor=vec4(o,1.);}`;
const SCENES = {
  jour: { a: '1c0c0b', b: '4a190e', h: '6a2412', ch: .56, pr: .30 },
  iftar: { a: '5e1a0c', b: 'c25a20', h: 'a83a16', ch: .5, pr: .62 },
  nuit: { a: '060403', b: '1a0f09', h: '000000', ch: .6, pr: .15 },
  dix: { a: '070404', b: '2b140b', h: '000000', ch: .6, pr: .24, dx: 1 },
  aid: { a: 'eab87c', b: 'fff0d8', h: '000000', ch: .6, pr: .16, cl: 1 },
};
const lin = (s) => [0, 2, 4].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
let cv = null, gl = null, loc = {}, mort = false;
let E = null, G = null, cle = ''; // E : ce que la roue montre ; G : où elle se trouve
let image = 0, avant = 0, vifs = 0, lent = 0, qual = .7, fige = false; // vifs : instant jusqu'auquel les flammes bougent
let sel = 0, cible = 0, on = 0; // jour en haut de la roue, jour demandé, lampes allumées (tous glissent vers leur valeur)

function ouvrir() {
  cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return false;
  const p = gl.createProgram();
  for (const [t, c] of [[gl.VERTEX_SHADER, 'attribute vec2 x;void main(){gl_Position=vec4(x,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(t);
    gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('roue', gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const ix = gl.getAttribLocation(p, 'x');
  gl.enableVertexAttribArray(ix); gl.vertexAttribPointer(ix, 2, gl.FLOAT, false, 0, 0);
  loc = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) });
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(image); image = 0; cv.remove(); cv = null; gl = null; cle = ''; });
  return true;
}
const pret = () => !mort && (gl || ouvrir() || !(mort = true));
const doux = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function peindre(W, H, scene, vie, nu) {
  const S = SCENES[scene], f = (k, v) => gl.uniform1f(loc[k], v), n = E ? E.n : 30, s = ((sel - 1) % n + n) % n + 1;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  gl.viewport(0, 0, W, H);
  gl.uniform2f(loc.r, W, H); gl.uniform2f(loc.c, G && !nu ? G.x / G.w : .5, G && !nu ? G.y / G.h : .5);
  f('R', G && !nu ? G.r / Math.min(G.w, G.h) : .45); f('L', !nu && G?.large ? 1 : 0); f('SO', G ? G.bas : 3);
  f('N', n); f('on', on); f('sel', s); f('ro', s * 2 * Math.PI / n); f('ph', s / 29.53 * 2 * Math.PI);
  f('t', performance.now() / 1000 % 1000); f('vie', vie); f('nu', nu ? 1 : 0);
  f('cl', S.cl || 0); f('dx', S.dx || 0); f('ch', S.ch); f('PR', S.pr);
  const bits = (a) => Array.from({ length: 15 }, (_, k) => (E?.lu.has(a + k) ? 2 ** k : 0)).reduce((x, y) => x + y);
  f('lua', bits(1)); f('lub', bits(16));
  for (const c of ['a', 'b', 'h']) gl.uniform3f(loc[c], ...lin(S[c]));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function trace(q, vie) { const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(G.max / (G.w * G.h))) * q; peindre(Math.round(G.w * k), Math.round(G.h * k), E.k, vie); }

function pas(t) {
  image = 0;
  if (!gl || !E || !cv.isConnected) return;
  const dt = Math.min(.05, avant ? (t - avant) / 1000 : .016);
  if (avant && t - avant > 34) lent++; else if (lent) lent -= .25;
  if (lent > 4) { // appareil modeste : moins de points tant que ça bouge, puis plus de flammes vivantes du tout
    lent = 0;
    if (qual > .5) qual = qual > .7 ? .7 : .5; else { fige = true; vifs = 0; }
  }
  avant = t;
  const d = cible - sel, m = E.on - on;
  sel = Math.abs(d) < .002 ? cible : sel + d * (1 - Math.exp(-dt * 7));
  on = Math.abs(m) < .002 ? E.on : on + m * (1 - Math.exp(-dt * 3.2));
  const reste = vifs - t, vie = Math.max(0, Math.min(1, reste / 1500));
  if (sel === cible && on === E.on && reste <= 0) { avant = 0; return trace(1, 0); }
  trace(qual, vie);
  image = requestAnimationFrame(pas);
}
function animer(ms = 9000) {
  if (!gl || !E) return;
  if (doux()) { sel = cible; on = E.on; return trace(1, 0); }
  vifs = fige ? 0 : performance.now() + ms;
  if (!image) { avant = 0; image = requestAnimationFrame(pas); }
}

/* Pose la roue dans `box`. e : { k scène, d jour montré, n durée du mois, on lampes allumées (13,4 : la 14e se remplit), lu juz lus }.
   g : { x, y, r centre et rayon en pixels, bas où le texte commence (0 à 1), large, max points }.
   Renvoie false si l'appareil ne sait pas la dessiner : le dégradé du style reste alors seul. */
export function lustre(box, e, g) {
  if (!pret()) return false;
  const w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return true;
  const neuf = !E, ici = cv.parentNode === box, k = JSON.stringify([e.k, e.n, w, h, g]), change = k !== cle || !ici, fini = !E || e.on !== E.on || String([...e.lu]) !== String([...E.lu]);
  if (!ici) box.appendChild(cv);
  E = e; G = { ...g, w, h }; cle = k;
  if (neuf) { sel = Math.max(1, e.d - 7); cible = e.d; on = 0; } // à l'ouverture, la roue arrive jusqu'à aujourd'hui en s'allumant
  if (change || fini) { if (!image) trace(doux() ? 1 : qual, 0); animer(neuf ? 9000 : 2500); }
  return true;
}
/* Amène un jour en haut de la roue, par le chemin le plus court. direct : suit le doigt, sans glisser. Renvoie le jour (1 à n). */
export function viser(j, direct) {
  if (!E) return 1;
  const n = E.n;
  if (direct) { cible = sel = j; } else { const d = ((j - cible) % n + n * 1.5) % n - n / 2; cible = Math.round(cible + d); }
  animer();
  return ((Math.round(cible) - 1) % n + n) % n + 1;
}
export const place = () => (E ? cible : 0);
/* L'ombre du motif de la coupole, pour le fond des autres pages. */
export function coupole(scene) {
  if (!pret()) return '';
  peindre(240, 520, scene, 0, true);
  const u = cv.toDataURL('image/jpeg', .8);
  if (E && cv.isConnected) trace(1, 0); else cle = '';
  return u;
}
