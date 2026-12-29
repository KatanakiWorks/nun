// Le lustre du Ramadan : trente lampes, la lune du soir au centre, et leur lumière sur la coupole.
// Un seul calque WebGL pour toute l'app, peint une fois puis gardé : il ne coûte rien tant que rien ne change.
const FS = `precision highp float;uniform vec2 r,c;uniform float R,on,ph,cl,dx,L,ch;uniform vec3 a,b,h;uniform float PR,J,SO,N;
float n(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,m=.5;for(int i=0;i<6;i++){s+=m*v(p);p=mat2(1.6,1.2,-1.2,1.6)*p;m*=.5;}return s;}
float e8(vec2 p){p=abs(p);return min(max(p.x,p.y),(p.x+p.y)*.7071);}
float aj(vec2 p,float w){vec2 q=fract(p)-.5;float d=e8(q)-.3535;float s=smoothstep(.016,.016+w,abs(d));float e=e8(mat2(.9239,.3827,-.3827,.9239)*q)-.185;s*=mix(1.,smoothstep(.012,.012+w,abs(e)),step(d,0.));vec2 z=fract(p+.5)-.5;return s*mix(1.,smoothstep(.010,.010+w,abs(e8(z)-.12)),step(0.,d));}
float tr(float d,float w){return 1.-smoothstep(w*.35,w*1.15,abs(d));}
void main(){float u=min(r.x,r.y),px=1.4/u/R;vec2 p=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y),q=(p-c*r)/u/R;float l=length(q),y=p.y/r.y;float g=fb(q*2.4+3.),f=fb(q*22.);
vec3 o=mix(b,a,smoothstep(.1,1.9,l))*(.72+.55*g+.12*(f-.5));o+=h*exp(-pow((y-ch)*3.4,2.))*(.8+.4*g);
float hal=0.,lum=0.,la=0.,lb=0.;vec3 lampe=vec3(0.);float ma=0.;
for(int i=0;i<30;i++){float k=float(i)+1.,pas=6.28318/N,t=k*pas;if(k>N+.5)break;vec2 d=vec2(sin(t),-cos(t)),e=vec2(cos(t),sin(t));float t2=t+pas*.5;
 la=max(la,1.-smoothstep(px*.35,px*1.1,abs(dot(q,vec2(sin(t2),-cos(t2)))-.4067)));lb=max(lb,1.-smoothstep(px*.35,px*1.1,abs(dot(q,d)-.6691)));
 float lit=clamp(on-k+1.,0.,1.),auj=1.-step(.5,abs(k-J)),imp=dx*step(20.5,k)*mod(k,2.);auj*=1.-cl;float r0=.485,r1=.83+.07*auj;float al=dot(q,d),x=dot(q,e),s=(al-r0)/(r1-r0);vec2 co=d*.67;float D=length(q-co);
 hal+=lit*(1.+1.1*auj)*(exp(-D*D*60.)*.45+exp(-D*8.)*.42);lum+=lit*exp(-D*2.6);
 float pd=length(q-d*(.885+.05*auj)),pr=.0105+.004*auj;float pm=1.-smoothstep(pr-px*.5,pr+px*.5,pd);if(pm>0.){vec3 pc=mix(vec3(.30,.13,.05),vec3(1.,.72,.38)*1.5,lit);pc=mix(pc,vec3(.55,.18,.05),cl);lampe=mix(lampe,pc,step(ma,pm));ma=max(ma,pm);}
 if(s>.012&&s<.992){float w=.066*pow(s,.80)*pow(1.-s,.80)*(1.+.75*s)*1.18*(1.+.16*auj);float dd=abs(x)-w;float m=1.-smoothstep(-px*.6,px*.6,dd);float bord=1.-smoothstep(px*.6,px*2.2,abs(dd));float xx=clamp(x/max(w,.001),-1.,1.);
  float fx=xx*(1.+.8*smoothstep(.5,1.,s)),coeur=exp(-fx*fx*5.5)*exp(-pow((s-.50)/.21,2.)),chaud=exp(-xx*xx*1.5)*exp(-pow((s-.53)/.32,2.)),verre=.42+.58*(1.-xx*xx);
  vec3 cg=vec3(.62,.17,.030)*(.45+.75*verre)*(.8+.4*f)+vec3(.95,.40,.10)*chaud*(.85+.5*auj)+vec3(1.,.74,.40)*coeur*(1.15+1.6*auj);cg=mix(cg,vec3(.60,.17,.045)*(.7+.6*verre)+vec3(1.,.55,.2)*coeur*.75,cl);
  float ref=exp(-pow((xx+.45)*4.,2.))*smoothstep(.2,.5,s)*smoothstep(.95,.6,s);vec3 ce=o*.62+vec3(.9,.50,.24)*(.012*verre+.075*ref)+vec3(1.,.58,.26)*bord*(.16+.7*imp);
  vec3 cc=mix(ce,cg+vec3(1.,.70,.36)*(ref*.22+bord*.45)*(1.-cl),lit);float mm=max(m,bord*.6);cc+=mix(vec3(1.,.58,.26)*.22,vec3(1.,.8,.5)*.35,lit)*(1.-smoothstep(px*.4,px*1.3,abs(abs(x)-w*.58)))*smoothstep(.12,.3,s)*(1.-cl);lampe=mix(lampe,cc,step(ma,mm));ma=max(ma,mm);}}
float th=atan(q.x,-q.y),lr=log(max(l,.02));float ex=smoothstep(1.04,1.16,l);float fl=smoothstep(1.02,2.6,l);float cote=.22+.78*clamp(lum*.085,0.,1.25);float moti=aj(vec2(th,lr)*20./6.28318+vec2(.5,.31),.05+.20*fl);
if(cl<.5)o+=vec3(1.,.47,.18)*moti*ex*cote*exp(-(l-1.)*1.15)*(.85+.4*g)*PR;else o*=mix(vec3(1.),vec3(.80,.66,.50),(1.-moti)*ex*exp(-(l-1.)*.8)*.85);
vec2 gq=q*17.;vec2 gi=floor(gq);float gs=n(gi+5.);o+=vec3(1.,.70,.38)*step(.955,gs)*(1.-smoothstep(.02,.09,length(fract(gq)-.5+(vec2(n(gi+1.),n(gi+2.))-.5)*.6)))*(.25+.9*n(gi+8.))*smoothstep(.95,1.2,l)*exp(-(l-1.)*1.1)*(1.-cl);
float dans=1.-smoothstep(1.-px,1.+px,l);float cer=1.-smoothstep(px*.5,px*1.6,abs(l-1.));cer=max(cer,.8*(1.-smoothstep(px*.5,px*1.4,abs(l-.4067))));cer=max(cer,.7*(1.-smoothstep(px*.5,px*1.4,abs(l-1.045))));
float ar=abs(cos(th*N*.5)),ar2=abs(sin(th*N*.5));float fes=max(tr(l-(.925+.050*pow(ar,.55)),px),.75*tr(l-(.925+.050*pow(ar2,.55)),px));fes=max(fes,.9*tr(l-.925,px));fes=max(fes,.8*tr(l-(1.045+.022*pow(abs(cos(th*N)),.6)),px));fes=max(fes,.8*tr(l-(.4067+.030*pow(ar,.6)),px));
float bi=length(vec2((mod(th+.05236,.10472)-.05236)*l,l-1.012));cer=max(cer,1.-smoothstep(.0045,.0045+px,bi));cer=max(cer,fes);
float fil=max(max(la*.62,lb*.38)*(1.-smoothstep(.925-px,.925,l))*step(.4067,l),cer);vec3 of=mix(vec3(1.,.60,.28),vec3(.45,.16,.05),cl);
o*=1.+lum*.10*(1.-cl);o+=vec3(1.,.42,.14)*hal*.20*(1.-cl*.8);o+=vec3(1.,.40,.13)*lum*.012*(1.-cl);o=mix(o,of*(cl>.5?1.:(.16+min(hal,1.6)*.75+lum*.03+PR*.9*step(.5,PR))),fil*(cl>.5?.42:.62));o=mix(o,lampe,ma);
float mr=.30;vec2 e=q/mr;float ll=length(e),z=sqrt(max(0.,1.-dot(e,e)));float M=1.-smoothstep(1.-px*3.,1.+px*3.,ll);
if(cl<.5){float lt=pow(clamp((e.x*sin(ph)-z*cos(ph))*1.5,0.,1.),.62);float mer=smoothstep(.40,.66,fb(e*1.35+vec2(4.2,8.)));float crat=fb(e*7.+2.);vec3 mo=vec3(1.,.76,.46)*(.98-.42*mer+.40*(crat-.45))*(.78+.3*z);float pl=.5-.5*cos(ph);o+=vec3(1.,.72,.42)*exp(-max(ll-1.,0.)*3.2)*.16*pl*(1.-M);o=mix(o,o*.22+vec3(.02,.013,.01)*(.4+crat)+mo*lt*(1.15+.9*(1.-pl)),M);}
else{float cs=M*smoothstep(1.-.02,1.+.02,length(e-vec2(-.36,-.0))/.86);o=mix(o,vec3(.60,.17,.045)*(.8+.5*f)+vec3(1.,.5,.2)*.18,cs);}
float som=L>.5?smoothstep(.55,-.1,p.x/r.x)*.55:smoothstep(SO-.12,SO+.24,y)*.86;o*=1.-som*(1.-cl);o*=1.-.35*smoothstep(.14,0.,y)*(1.-cl);
o=1.-exp(-o*1.6);o=pow(o,vec3(1./2.2));o+=(n(gl_FragCoord.xy)-.5)*.02;gl_FragColor=vec4(o,1.);}`;
export const SCENES = {
  jour: { a: '1c0c0b', b: '45190f', h: '6a2412', ch: .56, pr: .30 },
  iftar: { a: '5e1a0c', b: 'c25a20', h: 'a83a16', ch: .5, pr: .62 },
  nuit: { a: '060403', b: '140c08', h: '000000', ch: .6, pr: .15 },
  dix: { a: '070404', b: '27120a', h: '000000', ch: .6, pr: .24, dx: 1 },
  aid: { a: 'eab87c', b: 'fff0d8', h: '000000', ch: .6, pr: .16, cl: 1 },
};
const lin = (s) => [0, 2, 4].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
let cv = null, gl = null, loc = {}, fait = '', image = 0, vu = 0;

function ouvrir() {
  cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return false;
  const p = gl.createProgram();
  for (const [t, c] of [[gl.VERTEX_SHADER, 'attribute vec2 x;void main(){gl_Position=vec4(x,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(t);
    gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const ix = gl.getAttribLocation(p, 'x');
  gl.enableVertexAttribArray(ix); gl.vertexAttribPointer(ix, 2, gl.FLOAT, false, 0, 0);
  loc = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) });
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(image); cv.remove(); cv = null; gl = null; fait = ''; });
  return true;
}

/* Pose le lustre dans `box`. d : lampes allumées ; n : lampes en tout ; x, y, r : centre et rayon en pixels ; bas : où le texte commence (0 à 1).
   Renvoie false si l'appareil ne sait pas le dessiner : le dégradé du style reste alors seul. */
export function lustre(box, scene, d, { n, x, y, r, bas, large, max = 1.7e6 }) {
  if (vu < 0 || (!cv && !ouvrir())) { vu = -1; return false; }
  const w = box.clientWidth, h = box.clientHeight, S = SCENES[scene];
  if (!w || !h) return true;
  if (cv.parentNode !== box) box.appendChild(cv);
  const cle = [scene, d, n, w, h, x | 0, y | 0, r | 0].join();
  if (cle === fait) return true;
  fait = cle;
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(max / (w * h)));
  const peindre = (on, k) => {
    const W = Math.round(w * dpr * k), H = Math.round(h * dpr * k), u = Math.min(w, h);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H);
    const f = (name, v) => gl.uniform1f(loc[name], v);
    gl.uniform2f(loc.r, W, H); gl.uniform2f(loc.c, x / w, y / h);
    f('R', r / u); f('L', large ? 1 : 0); f('SO', bas); f('on', on); f('J', d); f('N', n); f('ph', (d / 29.53) * 2 * Math.PI);
    f('cl', S.cl || 0); f('dx', S.dx || 0); f('ch', S.ch); f('PR', S.pr);
    for (const c of ['a', 'b', 'h']) gl.uniform3f(loc[c], ...lin(S[c]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // Les lampes s'allument une à une à l'ouverture ; ensuite, seulement celle du soir.
  cancelAnimationFrame(image);
  const de = vu && vu <= d ? vu : 0, duree = vu ? 1600 : 1500;
  vu = d;
  if (de === d || matchMedia('(prefers-reduced-motion: reduce)').matches) { peindre(d, 1); return true; }
  let t0 = 0, lent = 0, avant = 0;
  const pas = (t) => {
    if (!gl) return;
    t0 = t0 || t;
    if (avant && t - avant > 90) lent++;
    avant = t;
    const q = Math.min(1, (t - t0) / duree);
    if (q === 1 || lent > 2) return peindre(d, 1); // appareil lent : tout de suite l'image finale
    peindre(de + (d - de) * (1 - (1 - q) ** 3), .6);
    image = requestAnimationFrame(pas);
  };
  peindre(de, .6);
  image = requestAnimationFrame(pas);
  return true;
}
