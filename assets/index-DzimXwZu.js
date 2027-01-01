(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var k=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),j=(e,t,n)=>e+(t-e)*n,P=e=>{let t=k(e);return t*t*(3-2*t)},F=e=>{let t=k(e);return t**3*(t*(t*6-15)+10)},i=window.matchMedia(`(prefers-reduced-motion: reduce)`),a=()=>i.matches,o=e=>{let t=e,n=0;return e=>{let r=performance.now(),i=Math.min((r-n)/1e3,.1);return n=r,t=a()||Math.abs(e-t)<.001?e:j(t,e,1-Math.exp(-8*i))}},s=(e,t=document)=>{let n=t.querySelector(e);if(!n)throw Error(`The page has no ${e}.`);return n},c=`#version 300 es
precision highp float;
uniform highp sampler2D points;
/* How wide and how high the window is, how high the picture, and how far the window is below its top. */
uniform vec4 view;
uniform vec4 looks[7];
uniform vec3 colours[7];
out vec3 normal;
out vec3 colour;
out float along;
out float depth;
out float lit;
out float share;
out float glint;

vec4 at(int index) { return texelFetch(points, ivec2(clamp(index, 0, 299), gl_InstanceID), 0); }

void main() {
  int index = gl_VertexID / 13;
  float turn = float(gl_VertexID % 13) / 12.0 * 6.2831853;
  vec4 here = at(index);
  vec3 ahead = normalize(at(index + 1).xyz - at(index - 1).xyz + vec3(1e-4, 0.0, 0.0));
  vec3 aside = abs(ahead.z) > 0.96 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 u = normalize(cross(ahead, aside));
  vec3 v = cross(u, ahead);
  vec4 look = looks[gl_InstanceID];
  normal = cos(turn) * u + sin(turn) * v;
  vec3 place = here.xyz + normal * look.x;
  float nearness = 1500.0 / (1500.0 - place.z);
  vec2 middle = view.xy * 0.5;
  vec2 seen = (place.xy - middle) * nearness + middle + vec2(0.0, view.w);
  gl_Position = vec4(seen.x / middle.x - 1.0, 1.0 - 2.0 * seen.y / view.z, -place.z / 3000.0, 1.0);
  colour = colours[gl_InstanceID];
  along = here.w;
  glint = look.w;
  depth = here.z;
  lit = look.y;
  share = float(index) / 299.0 - look.z;
}`,l=`#version 300 es
precision highp float;
in vec3 normal;
in vec3 colour;
in float along;
in float depth;
in float lit;
in float share;
in float glint;
uniform vec3 ground;
out vec4 paint;

void main() {
  if (share > 0.0) discard;
  vec3 n = normalize(normal);
  vec3 mirrored = vec3(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0);
  float lamp = dot(mirrored, normalize(vec3(-0.55, -0.72, 0.42)));
  float behind = dot(mirrored, normalize(vec3(0.75, 0.5, -0.2)));
  float wide = smoothstep(0.05, 0.85, lamp);
  float narrow = smoothstep(0.72, 0.95, behind);
  float core = smoothstep(0.86, 0.99, lamp);
  float run = pow(0.5 + 0.5 * sin(along * 0.0042 - glint), 10.0);
  vec3 seen = colour * (0.27 + 0.62 * wide + 0.3 * narrow);
  seen += mix(colour, vec3(1.0), 0.75) * core * (0.3 + 0.7 * run);
  seen += colour * run * 0.22;
  seen = mix(ground, seen, lit * mix(0.4, 1.0, smoothstep(-260.0, 60.0, depth)));
  paint = vec4(seen, 1.0);
}`,u=(e,t,n)=>{let r=e.createShader(t);if(!r)throw Error(`No shader.`);return e.shaderSource(r,n),e.compileShader(r),r},d=()=>{let e=[];for(let t=0;t<299;t++)for(let n=0;n<12;n++){let r=t*13+n;e.push(r,r+13,r+1,r+1,r+13,r+13+1)}return new Uint16Array(e)},f=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)/255),p=(e,t,n)=>{let r=e.getContext(`webgl2`,{alpha:!0,antialias:!0,premultipliedAlpha:!0}),i=r?.createProgram();if(!r||!i||(r.attachShader(i,u(r,r.VERTEX_SHADER,c)),r.attachShader(i,u(r,r.FRAGMENT_SHADER,l)),r.linkProgram(i),!r.getProgramParameter(i,r.LINK_STATUS)))return null;r.useProgram(i),r.bindVertexArray(r.createVertexArray());let a=d();r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,r.createBuffer()),r.bufferData(r.ELEMENT_ARRAY_BUFFER,a,r.STATIC_DRAW),r.bindTexture(r.TEXTURE_2D,r.createTexture()),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.NEAREST),r.enable(r.DEPTH_TEST),r.uniform3fv(r.getUniformLocation(i,`colours`),t.flatMap(f)),r.uniform3fv(r.getUniformLocation(i,`ground`),f(n));let o=r.getUniformLocation(i,`view`),s=r.getUniformLocation(i,`looks`),p=new Float32Array(8400),m=new Float32Array(28);return{points:p,looks:m,begin:({width:t,height:n,below:i})=>{let a=Math.min(window.devicePixelRatio,2),[s,c]=[Math.round(t*a),Math.round(e.clientHeight*a)];(e.width!==s||e.height!==c)&&(e.width=s,e.height=c),r.viewport(0,0,s,c),r.clear(r.COLOR_BUFFER_BIT|r.DEPTH_BUFFER_BIT),r.uniform4f(o,t,n,e.clientHeight,i)},draw:()=>{r.texImage2D(r.TEXTURE_2D,0,r.RGBA32F,300,7,0,r.RGBA,r.FLOAT,p),r.uniform4fv(s,m),r.drawElementsInstanced(r.TRIANGLES,a.length,r.UNSIGNED_SHORT,0,7)}}},{PI:m,sin:h,cos:g}=Math,_=(e,t,n)=>{let r=t+(e-1)*(m/3),i=e===0?0:2*n;return{aside:g(r)*i,up:h(r)*i}},v=({width:e,height:t,isNarrow:n,seconds:r},i,a)=>(o,s,c)=>{let l=a[o],u=h(r*.45+o*1.9)*5,d=r*.09;if(n){let n=(o-3)*t*.016*g(s*m*1.4+d);c.x=j(e*1.3,l.x+u,h(s*m/2)**1.4),c.y=j(i+t*.76+n,l.y,s**2.2),c.z=(o-3)*14*h(s*m)*h(s*m*1.4+d);return}let f=j(i-t*.15,l.y,s),p=(f-i)/t,_=p*m+o*.16+d+.6,v=(o-3)*e*.042,y=F((f-i-t*.62)/(l.y-i-t*.66));c.x=j(e*(.79+.085*h(p*m+1.3+d*.7))+v*g(_),l.x+u,y),c.y=f,c.z=v*h(_)*1.6*(1-y)},y=({thick:e,spin:t},{x:n,y:r,radius:i})=>(a,o,s)=>{let c=o*m*2.006,{aside:l,up:u}=_(a,c*7-t,e);s.x=n+g(c)*(i+l),s.y=r+h(c)*(i+l),s.z=u},b=(e,{thick:t,spin:n})=>e/(t*5.2)-n,x=(e,t,n,r,i)=>{let a=v(e,t,n),[o,s]=i?[.4,.74]:[.55,1];return(t,c,l)=>{if(c<=o){a(t,c/o,l);return}let u=n[t],d=(r.top+r.bottom)/2;if(c<=s||!i){let n=(c-o)/(s-o);l.y=j(u.y,d,n);let i=F((l.y-u.y)/(r.top-u.y)*1.02),{aside:a,up:f}=_(t,b(l.y-d,e),e.thick),p=i**5,m=h(e.seconds*.45+t*1.9)*5*(1-i);l.x=j(u.x+m,r.x,i)+a*p,l.z=f*p;return}l.y=j(d,i.y,(c-s)/(1-s));let{aside:f,up:p}=_(t,b(l.y-d,e),e.thick);l.x=j(r.x,i.x,F((l.y-r.bottom)/(i.y-r.bottom)))+f,l.z=p}},S=(e,{at:t,top:n,bottom:r,from:i},a)=>(o,s,c)=>{let l=j(n,r,s),{aside:u,up:d}=_(o,b(l-i,e),e.thick),f=a?.isOf(o)?a.share(l):0,p=(t(l+1)-t(l-1))/2,m=u/Math.hypot(1,p);c.x=j(t(l)+m,a?.to??0,f),c.y=l-p*m,c.z=d*(1-f)},C=(e,t,n)=>(r,i,a)=>{let o=Math.abs(n.y-t.y)>Math.abs(n.x-t.x),{aside:s,up:c}=_(r,b(i*Math.hypot(n.x-t.x,n.y-t.y),e),e.thick);a.x=j(t.x,n.x,o?P(i):i)+(o?s:0),a.y=j(t.y,n.y,o?i:P(i))+(o?0:s),a.z=c},w=({thick:e},t,n,r,i,a)=>(o,s,c)=>{c.x=j(t.x,r,s);let l=P((c.x-n)/(r-n));c.y=j(t.y,j(i,a,o/6),l),c.z=(3-Math.abs(o-3))*e*2*(1-l)},T={x:0,y:0,z:0},E=({shape:e},t,n)=>(e(t,n,T),T),D=({points:e,looks:t},n,r,i)=>{for(let a=0;a<7;a++){let[o,s,c,l]=[0,0,0,0];for(let t=0;t<300;t++){let n=E(r,a,t/299);o+=t===0?0:Math.hypot(n.x-s,n.y-c,n.z-l),{x:s,y:c,z:l}=n,e.set([s,c,l,o],(a*300+t)*4)}let{thick:u,lit:d}=r.look?.(a)??{thick:1,lit:1},f=P(i*1.6-a/7*.6)*1.01;t.set([u*n.thick,d,f,n.seconds*.55+a*1.4],a*4)}},O=e=>{let{scrollY:t,innerHeight:n}=window,r=document.body.offsetHeight-e.clientHeight,i=Math.max(0,Math.min(r,Math.round(t-(e.clientHeight-n)/2)));return e.style.transform=`translateY(${i}px)`,t-i},e=e=>{let t=getComputedStyle(document.documentElement),n=p(e,Array.from({length:7},(e,n)=>t.getPropertyValue(`--strand-${n}`).trim()),t.getPropertyValue(`--stage`).trim());return{begin:({width:t,height:r})=>{n?.begin({width:t,height:r,below:O(e)})},draw:(e,t,r)=>{n&&(D(n,e,t,r),n.draw())}}},A=e=>{let{clientWidth:t,clientHeight:n}=document.documentElement;return{width:t,height:n,isNarrow:t<860&&t<n,thick:Math.min(t*.0016+1.9,n*.0055),seconds:a()?0:e,spin:a()?0:e*.3}},t=(e,t)=>{let n=performance.now(),r=new Map,i=o=>{requestAnimationFrame(i);let s=(o-n)/1e3,c=A(s),l=t.filter(({section:e})=>{let{top:t,bottom:n}=e.getBoundingClientRect();return t<c.height&&n>0});if(l.length!==0){e.begin(c);for(let t of l){let{top:n,bottom:i}=t.section.getBoundingClientRect();!r.has(t)&&n<c.height*.7&&i>c.height*.3&&r.set(t,s);let o=s-(r.get(t)??s),l=t.at(c);e.draw(c,l,a()||t.isWhole?1:o/2.4)}}};requestAnimationFrame(i)},M=[2,3,1,4,5,0],N=()=>{let e=s(`.try`),[t,n,r]=[`.state`,`.done`,`.text`].map(t=>s(t,e)),i=s(`.undo`,e),a=[...e.querySelectorAll(`[data-answer]`)],o=s(`.written`,e);o.inert=!0;for(let s of a)s.addEventListener(`click`,()=>{r.textContent=s.dataset.answer??``,e.dataset.state=`wrote`,t.textContent=`Finished`,n.textContent=`You said: ${s.textContent.trim()}. It is in the document now.`,o.inert=!1,i.focus({preventScroll:!0})});i.addEventListener(`click`,()=>{e.dataset.state=`asks`,t.textContent=`Waits for you`,n.textContent=``,o.inert=!0,a[0].focus({preventScroll:!0})})},n=()=>{N();let e=s(`.paper`),t=[...document.querySelectorAll(`.deeds > li`)],n=t.map(e=>s(`picture`,e)),r=e=>({...e,thick:e.thick*(e.isNarrow?.62:.8)}),i=({width:e})=>{let{left:t}=n[0].getBoundingClientRect();return e<860?t/2:t-e*.028},a=s(`h3`,t[0]),o=()=>Math.min(n[0].getBoundingClientRect().top,window.innerWidth<860?a.getBoundingClientRect().top:1/0);return[{section:s(`.agents`),isWhole:!0,at:t=>{let n=r(t),{left:a,bottom:s,width:c}=e.getBoundingClientRect(),l=o(),[u,d]=[a+Math.min(110,c*.3),i(n)];return{shape:S(n,{at:e=>j(u,d,P((e-s)/(l-s))),top:s-60,bottom:l,from:l})}}},...t.map((e,a)=>({section:e,isWhole:!0,at:s=>{let c=r(s),{top:l,bottom:u}=e.getBoundingClientRect(),d=n[a].getBoundingClientRect(),f=a===t.length-1,p=i(c),[m,h]=[d.top+d.height*.16,d.bottom-d.height*.12];return{shape:S(c,{at:()=>p,top:a===0?o():l,bottom:f?h:u,from:o()},{isOf:e=>f||e===M[a],to:d.left+50,share:e=>P((e-m)/90)*(f?1:P((h-e)/90))})}}}))]},r=()=>{let e=s(`.compare`),t=s(`input`,e),n=()=>{e.style.setProperty(`--shown`,`${t.valueAsNumber}%`)};t.addEventListener(`input`,n),n()},I=`mohammad-dwairi/strander`,L=()=>{let e=s(`dialog`),t=s(`.get`,e),[n,r]=[`.version`,`.size`].map(t=>s(t,e)),i=!1,a=async()=>{i=!0;let e=await(await fetch(`https://api.github.com/repos/${I}/releases/latest`)).json(),a=e.assets.find(({name:e})=>e.endsWith(`.dmg`));a?.browser_download_url.startsWith(`https://github.com/${I}/releases/download/`)&&(t.href=a.browser_download_url,n.textContent=e.tag_name.replace(/^v/,``),r.textContent=`${Math.round(a.size/1e6)} MB`)};document.querySelectorAll(`[data-download]`).forEach(t=>{t.addEventListener(`click`,t=>{t.preventDefault(),e.dataset.state=`asks`,e.showModal(),i||a().catch(()=>{})})}),t.addEventListener(`click`,()=>{e.dataset.state=`gets`,s(`.done`,e).focus()}),e.querySelectorAll(`[data-close]`).forEach(t=>{t.addEventListener(`click`,()=>{e.close()})}),e.addEventListener(`click`,({target:t})=>{t===e&&e.close()})},R=()=>{let e=s(`.inside`),t=s(`.slides`,e),n=[...t.children],r=[...e.querySelectorAll(`.kinds button`)],i=[...e.querySelectorAll(`.said p`)],[o,c]=[`before`,`next`].map(t=>s(`[data-go="${t}"]`,e)),l=-1,u=e=>{e!==l&&(l=e,n.forEach((t,n)=>{t.dataset.is=n===e?`here`:`away`}),r.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))}),i.forEach((t,n)=>{t.dataset.is=n===e?`here`:`away`}),o.disabled=e===0,c.disabled=e===n.length-1)},d=e=>{let{offsetLeft:r,offsetWidth:i}=n[e];return r+i/2-t.clientWidth/2},f=e=>{t.scrollTo({left:d(k(e,0,n.length-1)),behavior:a()?`instant`:`smooth`})},p=()=>{let e=n.map((e,n)=>Math.abs(d(n)-t.scrollLeft));u(e.indexOf(Math.min(...e)))};t.addEventListener(`scroll`,p,{passive:!0}),r.forEach((e,t)=>{e.addEventListener(`click`,()=>{f(t)})}),o.addEventListener(`click`,()=>{f(l-1)}),c.addEventListener(`click`,()=>{f(l+1)}),n.forEach((e,t)=>{e.addEventListener(`click`,()=>{f(t)})}),p()},z=()=>{let e=s(`.act.last`),t=s(`.tile`,e);return{section:e,at:e=>{let{left:n,top:r,width:i}=t.getBoundingClientRect();return{shape:y(e,{x:n+i/2,y:r+i/2,radius:i*.86})}}}},B=()=>{let e=s(`.all`),t=s(`.compare`),n=s(`h2`,e),r=[...e.querySelectorAll(`dl > div`)];return{section:s(`.ends`),at:e=>{let i={...e,thick:e.thick*(e.isNarrow?.5:.62)},{left:a,bottom:o}=t.getBoundingClientRect(),s=n.getBoundingClientRect().left/2,c=i.isNarrow?9:s;return{shape:((e,t,n,r,i,a)=>(o,s,c)=>{let{thick:l}=e,u=n+(3-o)*l*1.7,d=22+o*l*1.7,f=i[o]-d-t.y,p=d*m/2,v=s*(f+p+a-u-d),y=Math.min(v,f),x=P((f-v)/(l*30)),{aside:S,up:C}=_(o,b(y,e),l),w=j(t.x,n,F(y/(r-t.y))),T=Math.min(p,Math.max(0,v-f))/d;c.x=j(u,w+S,x)+d*(1-g(T))+Math.max(0,v-f-p),c.y=t.y+y+d*h(T),c.z=C*x})(i,{x:a+60,y:o-30},c,n.getBoundingClientRect().top-10,r.map(e=>e.getBoundingClientRect().bottom),i.width+20)}}}},V=.46,H=()=>{let e=s(`.bar .name`),t=s(`.mark`,e),n=s(`.room-of-name`);if(a())return;document.documentElement.dataset.name=`moves`;let[r,i]=[0,0],o=()=>{let e=n.offsetHeight===0?0:1-k(window.scrollY/i);t.style.transform=`translate(${r*e}px, ${i*e}px) scale(${j(V,1,e)})`},c=CSS.supports(`animation-timeline`,`scroll()`),l=()=>{let a=e.getBoundingClientRect(),s=n.getBoundingClientRect();r=s.left+(s.width-t.offsetWidth)/2-a.left,getComputedStyle(n).textAlign!==`center`&&(r=s.left-a.left),i=Math.max(1,s.top+window.scrollY-a.top),c?(t.style.setProperty(`--x`,`${r}px`),t.style.setProperty(`--y`,`${i}px`)):o()};c||window.addEventListener(`scroll`,o,{passive:!0}),new ResizeObserver(l).observe(document.body),document.fonts.ready.then(l),l()},U=[1,0,2,3,5],W=[[.3,.72],[.12,.4],[.51,.52],[.7,.8],[.42,.24],[.9,.44],[.63,.24]],G=[[.72,.13],[.24,.26],[.64,.42],[.27,.6],[.06,.1],[.7,.78],[.94,.2]],K=()=>{let e=s(`.notes`),t=[...e.querySelectorAll(`li`)],n=s(`.wound .tile`),r=s(`.slides`),i=({width:t,isNarrow:n})=>{let{top:r,height:i}=e.getBoundingClientRect();return(n?G:W).map(([e,n])=>({x:e*t,y:r+n*i}))};return{section:s(`.begins`),at:a=>{let o=i(a),{top:c}=e.getBoundingClientRect();t.forEach((e,t)=>{let{x:n,y:r}=o[U[t]];e.style.translate=`calc(${n+Math.sin(a.seconds*.45+U[t]*1.9)*5}px - 50%) ${r-c-3}px`});let l=n.getBoundingClientRect(),u={x:l.left+l.width/2,top:l.top,bottom:l.bottom},d=a.isNarrow?void 0:{x:a.width*.74,y:r.getBoundingClientRect().top+60};return{shape:x(a,s(`.open`).getBoundingClientRect().top,o,u,d)}}}},q=[[`Claude Code`,`Working`,`I read the plan and took PAY-12. The basket is kept for a day now, and I wrote down why.`],[`Codex`,`Working`,`I read the same plan, and what Claude Code wrote. I go on with PAY-12, where it stopped.`],[`Claude Desktop`,`Finished`,`You asked why the price is kept. It is in the plan, under “What we decided”.`],[`Your own app`,`Connected`,`I speak MCP, so I find the same plan, the same board and the same decisions.`]],J=()=>{let e=s(`.switch`),t=s(`.desk .card`,e),[n,r,i]=[`b`,`.state`,`.says`].map(e=>s(e,t)),a=s(`.apps`,e),c=[...e.querySelectorAll(`li button`)],l=o(0),u=0,d=e=>{u=e,c.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))}),[n.textContent,r.textContent,i.textContent]=q[e],t.classList.remove(`comes`),t.offsetWidth,t.classList.add(`comes`)};return c.forEach((e,t)=>{e.addEventListener(`click`,()=>{t!==u&&d(t)})}),d(0),{section:e,at:e=>{let n={...e,thick:e.thick*.8},{left:r,top:i,width:o,height:s}=t.getBoundingClientRect(),d=c[u].getBoundingClientRect(),f=a.getBoundingClientRect(),p=f.top+l(d.top+d.height/2-f.top);if(f.bottom<i){let e=r+o/2;return{shape:C(n,{x:e,y:f.bottom+14},{x:e,y:i+20})}}return{shape:C(n,{x:d.right-12,y:p},{x:r+20,y:i+s/2})}}}},Y={"checkout/price.ts":`import { get, kept } from '../net'

/** What a basket costs. */
export const price = kept(60, async (basket) => {
  if (basket.total) {
    return basket.total
  }
  const answer = await get(\`/price/\${basket.id}\`)
  return answer.total
})`,"checkout/pay.ts":`import { price } from './price'

export const pay = async (basket, card) => {
  const total = await price(basket)
  const receipt = await card.charge(total)
  price.forget(basket.id)
  return receipt
}`,"routes.ts":`import { basket, checkout, home, order } from './pages'

/** Everything that a person can open. */
export const routes = {
  '/': home,
  '/basket': basket,
  '/pay': checkout,
  '/orders/:id': order
}`,"money.ts":`/** In cents, so that no rounding loses any. */
export type Money = number

export const show = (amount: Money) =>
  format.format(amount / 100)

export const add = (...amounts: Money[]) =>
  amounts.reduce((sum, one) => sum + one, 0)`,"checkout/pay.test.ts":`import { pay } from './pay'

test('a failed card keeps the basket', async () => {
  await pay(basket, brokenCard)
  const kept = await find(basket.id)
  expect(kept).toEqual(basket)
})`,"change:checkout/price.ts":` /** What a basket costs. */
-export const price = async (basket) => {
-  log('asked again')
+export const price = kept(60, async (basket) => {
+  if (basket.total) {
+    return basket.total
+  }
   const answer = await get(\`/price/\${basket.id}\`)
   return answer.total
-}
+})`,"change:net/kept.ts":`+const answers = new Map()
+
+/** Keeps an answer for some minutes. */
+export const kept = (minutes, ask) => async (about) => {
+  const known = answers.get(about.id)
+  if (known && known.until > Date.now()) {
+    return known.value
+  }
+  const value = await ask(about)
+  answers.set(about.id, { value, until: soon(minutes) })
+  return value
+}`},X=[{title:`How a price is found`,text:`A basket asks for its price once and keeps it. This is the way of one price, from the first question until the basket is paid.`,size:`4 steps, 2 files`,steps:[{title:`The answer is kept for an hour`,text:`Whoever comes back finds the same price, because [it is kept]. The number is in minutes, and the plan says a day. This is the line to change.`,file:`checkout/price.ts`,lines:[4,4]},{title:`A known price comes back at once`,text:`The basket is asked first. If it [has a total], nobody waits, and the shop hears nothing.`,file:`checkout/price.ts`,lines:[5,7]},{title:`Only then the shop is asked`,text:`This is [the one request] that is left. Before, there were three, and each waited for the one before.`,file:`checkout/price.ts`,lines:[8,9]},{title:`A paid basket is forgotten`,text:`Once the card is charged, [its price goes], so the next basket begins anew.`,file:`checkout/pay.ts`,lines:[5,6]}]},{title:`Where to start in the shop`,text:`Three files say most of what you have to know before you change something here.`,size:`3 steps, 3 files`,steps:[{title:`Every page has its line here`,text:`What a person can open is in [one list]. Take the address from the browser, and you know the file to read.`,file:`routes.ts`,lines:[4,9]},{title:`Money is always in cents`,text:`No amount has a point in it. It gets one [when it is shown], and nowhere else.`,file:`money.ts`,lines:[4,5]},{title:`The tests say what must hold`,text:`Read their names first. [This one] is the promise that people notice when it breaks.`,file:`checkout/pay.test.ts`,lines:[3,7]}]},{title:`Keep the price with the basket`,text:`Pull request 51 asks the shop for each price once. Read it in this order, and you have seen all that matters.`,size:`3 steps, 2 of 6 files`,steps:[{title:`What is new: an answer that stays`,text:`It looks for [an answer that is still good] before it asks anybody.`,file:`change:net/kept.ts`,lines:[5,8]},{title:`The price uses it`,text:`[The function] is the same as before, with that around it. The old line for the log is gone.`,file:`change:checkout/price.ts`,lines:[2,4]},{title:`What to look at twice`,text:`A total that is there is [never asked for again], also when the basket has changed since. Is that what we want?`,file:`change:checkout/price.ts`,lines:[5,7]}]}],Z=/(?<comment>\/\*\*.*?\*\/)|(?<string>'[^']*'|`[^`]*`)|(?<keyword>\b(?:import|from|export|const|type|async|await|return|if|new)\b)|(?<number>\b\d+\b)|(?<call>\b\w+(?=\())/g,ee=(e,t)=>{let n=0;for(let r of t.matchAll(Z)){e.append(t.slice(n,r.index));let i=document.createElement(`i`);i.className=Object.entries(r.groups??{}).find(([,e])=>e!==void 0)?.[0]??``,i.textContent=r[0],e.append(i),n=r.index+r[0].length}e.append(t.slice(n)||` `)},te=e=>{let t=e.startsWith(`change:`),n=0;return Y[e].split(`
`).map(e=>{let r=document.createElement(`li`),i=t?e[0]:` `;i!==`-`&&n++,r.dataset.number=i===`-`?``:String(n),(i===`+`||i===`-`)&&(r.dataset.kind=i===`+`?`added`:`removed`);let a=document.createElement(`code`);return ee(a,t?e.slice(1):e),r.append(a),r})},Q=(e,t=``,n=``)=>{let r=document.createElement(e);return r.textContent=t,r.className=n,r},$=e=>{let t=Q(`p`),[n,r,i]=e.split(/[[\]]/);return t.append(n),r&&t.append(Q(`u`,r),i),t};H(),L(),R(),r(),t(e(s(`.strands`)),[K(),(()=>{let e=s(`.tour`),t=s(`.led`,e),[n,r,i,a,c,l,u]=[`.name-of-tour`,`.words-of-step`,`.contents`,`.file`,`.path`,`.code`,`.dots`].map(e=>s(e,t)),d=[...e.querySelectorAll(`.kinds-of-tour button`)],[f,p]=[`back`,`next`].map(e=>s(`[data-go="${e}"]`,t)),[v,y,x,S,C]=[0,1,2,3,4].map(()=>o(0)),T=X[0],E=0,D=``,O=[],A=(...e)=>{let t=Q(`div`);t.append(...e),r.replaceChildren(t)},M=e=>{if(E=k(e,0,T.steps.length),t.dataset.is=E===0?`opening`:`step`,n.textContent=E===0?``:T.title,[...u.children].forEach((e,t)=>{let n=s(`button`,e);e.toggleAttribute(`data-was`,t<E),t===E?n.setAttribute(`aria-current`,`step`):n.removeAttribute(`aria-current`)}),f.disabled=E===0,p.disabled=E===T.steps.length,E===0){let e=Q(`button`,`Start the tour`,`button large`);e.type=`button`,e.addEventListener(`click`,()=>{M(1),p.focus({preventScroll:!0})}),A(Q(`h3`,T.title),$(T.text),Q(`p`,T.size,`size-of-tour`),e),O=[...i.querySelectorAll(`li`)];return}let r=T.steps[E-1];if(A(Q(`h3`,r.title),$(r.text)),D!==r.file){D=r.file;let[e,...t]=r.file.replace(`change:`,``).split(`/`).reverse();c.replaceChildren(Q(`b`,e),` ${[`shop`,`src`,...t].join(`/`)}`),l.replaceChildren(...te(r.file)),l.classList.remove(`comes`),l.offsetWidth,l.classList.add(`comes`)}let a=[...l.children];O=a.slice(r.lines[0]-1,r.lines[1]),a.forEach(e=>{e.dataset.is=O.includes(e)?`lit`:`dim`})},N=e=>{T=X[e],d.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))}),i.replaceChildren(...T.steps.map(({title:e},t)=>{let[n,r]=[Q(`li`),Q(`button`)];return r.type=`button`,r.append(Q(`span`,String(t+1)),e),r.addEventListener(`click`,()=>{M(t+1),p.focus({preventScroll:!0})}),n.append(r),n})),u.replaceChildren(...[T.title,...T.steps.map(({title:e})=>e)].map((e,t)=>{let[n,r]=[Q(`li`),Q(`button`)];return r.type=`button`,r.setAttribute(`aria-label`,e),r.title=e,r.addEventListener(`click`,()=>{M(t)}),n.append(r),n})),M(0)};return d.forEach((e,t)=>{e.addEventListener(`click`,()=>{N(t)})}),f.addEventListener(`click`,()=>{M(E-1),f.disabled&&p.focus({preventScroll:!0})}),p.addEventListener(`click`,()=>{M(E+1),p.disabled&&f.focus({preventScroll:!0})}),t.addEventListener(`keydown`,({key:e})=>{e===`ArrowRight`?M(E+1):e===`ArrowLeft`&&M(E-1)}),N(0),{section:t,at:e=>{let n=t.getBoundingClientRect(),o=(E===0?i:a).getBoundingClientRect(),[c,l]=[O[0],O[O.length-1]].map(e=>e.getBoundingClientRect()),u=(c.top+l.bottom)/2,d=r.querySelector(`u`)?.getClientRects(),f=d?d[d.length-1]:s(`.button`,r).getBoundingClientRect(),p=o.left>f.left+200,T=e.thick*(p?.7:.8),D={...e,thick:T},k=Math.max((l.bottom-c.top)/2-T*2,T*6.6),A=n.top+S(u-k-n.top),M=n.top+C(u+k-n.top),N=x(E===0?o.left-8:o.left+6);if(!p)return{shape:((e,t,n,r,i)=>(a,o,s)=>{let{thick:c}=e,l=t.x+(a-3)*c*1.6,u=j(r,i,a/6),d=n-l,f=Math.max(0,t.y-u-d),p=o*(f+d*m/2),{aside:v,up:y}=_(a,b(p,e),c),x=P((f-p)/(c*34)),S=Math.max(0,p-f)/d,C=70*(1-P(p/150));s.x=j(l,t.x+v,x)+d*(1-g(S))-C,s.y=t.y-Math.min(p,f)-d*h(S),s.z=y*x})(D,{x:o.left/2,y:n.bottom},N,A,M)};let F=d!==void 0;return{shape:w(D,{x:v(f.right-(F?2:12)),y:n.top+y((F?f.bottom+5:f.top+f.height/2)-n.top)},r.getBoundingClientRect().right,N,A,M)}}}})(),...n(),J(),B(),z()]);