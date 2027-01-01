(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var O=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),A=(e,t,n)=>e+(t-e)*n,j=e=>{let t=O(e);return t*t*(3-2*t)},M=e=>{let t=O(e);return t**3*(t*(t*6-15)+10)},i=window.matchMedia(`(prefers-reduced-motion: reduce)`),a=()=>i.matches,o=e=>{let t=e,n=0;return e=>{let r=performance.now(),i=Math.min((r-n)/1e3,.1);return n=r,t=a()||Math.abs(e-t)<.001?e:A(t,e,1-Math.exp(-8*i))}},s=(e,t=document)=>{let n=t.querySelector(e);if(!n)throw Error(`The page has no ${e}.`);return n},c=`#version 300 es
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
}`,u=(e,t,n)=>{let r=e.createShader(t);if(!r)throw Error(`No shader.`);return e.shaderSource(r,n),e.compileShader(r),r},d=()=>{let e=[];for(let t=0;t<299;t++)for(let n=0;n<12;n++){let r=t*13+n;e.push(r,r+13,r+1,r+1,r+13,r+13+1)}return new Uint16Array(e)},f=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)/255),p=(e,t,n)=>{let r=e.getContext(`webgl2`,{alpha:!0,antialias:!0,premultipliedAlpha:!0}),i=r?.createProgram();if(!r||!i||(r.attachShader(i,u(r,r.VERTEX_SHADER,c)),r.attachShader(i,u(r,r.FRAGMENT_SHADER,l)),r.linkProgram(i),!r.getProgramParameter(i,r.LINK_STATUS)))return null;r.useProgram(i),r.bindVertexArray(r.createVertexArray());let a=d();r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,r.createBuffer()),r.bufferData(r.ELEMENT_ARRAY_BUFFER,a,r.STATIC_DRAW),r.bindTexture(r.TEXTURE_2D,r.createTexture()),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.NEAREST),r.enable(r.DEPTH_TEST),r.uniform3fv(r.getUniformLocation(i,`colours`),t.flatMap(f)),r.uniform3fv(r.getUniformLocation(i,`ground`),f(n));let o=r.getUniformLocation(i,`view`),s=r.getUniformLocation(i,`looks`),p=new Float32Array(8400),m=new Float32Array(28);return{points:p,looks:m,begin:({width:t,height:n,below:i})=>{let a=Math.min(window.devicePixelRatio,2),[s,c]=[Math.round(t*a),Math.round(e.clientHeight*a)];(e.width!==s||e.height!==c)&&(e.width=s,e.height=c),r.viewport(0,0,s,c),r.clear(r.COLOR_BUFFER_BIT|r.DEPTH_BUFFER_BIT),r.uniform4f(o,t,n,e.clientHeight,i)},draw:()=>{r.texImage2D(r.TEXTURE_2D,0,r.RGBA32F,300,7,0,r.RGBA,r.FLOAT,p),r.uniform4fv(s,m),r.drawElementsInstanced(r.TRIANGLES,a.length,r.UNSIGNED_SHORT,0,7)}}},{PI:m,sin:h,cos:g}=Math,_=(e,t,n)=>{let r=t+(e-1)*(m/3),i=e===0?0:2*n;return{aside:g(r)*i,up:h(r)*i}},v=({width:e,height:t,isNarrow:n,seconds:r},i,a)=>(o,s,c)=>{let l=a[o],u=h(r*.45+o*1.9)*5,d=r*.09;if(n){let n=(o-3)*t*.016*g(s*m*1.4+d);c.x=A(e*1.3,l.x+u,h(s*m/2)**1.4),c.y=A(i+t*.76+n,l.y,s**2.2),c.z=(o-3)*14*h(s*m)*h(s*m*1.4+d);return}let f=A(i-t*.15,l.y,s),p=(f-i)/t,_=p*m+o*.16+d+.6,v=(o-3)*e*.042,y=M((f-i-t*.62)/(l.y-i-t*.66));c.x=A(e*(.79+.085*h(p*m+1.3+d*.7))+v*g(_),l.x+u,y),c.y=f,c.z=v*h(_)*1.6*(1-y)},y=({thick:e,spin:t},{x:n,y:r,radius:i})=>(a,o,s)=>{let c=o*m*2.006,{aside:l,up:u}=_(a,c*7-t,e);s.x=n+g(c)*(i+l),s.y=r+h(c)*(i+l),s.z=u},b=(e,{thick:t,spin:n})=>e/(t*5.2)-n,x=(e,t,n,r)=>{let i=v(e,t,n);return(t,a,o)=>{if(a<=.55){i(t,a/.55,o);return}let s=n[t],c=(r.top+r.bottom)/2;o.y=A(s.y,c,(a-.55)/.44999999999999996);let l=M((o.y-s.y)/(r.top-s.y)*1.02),{aside:u,up:d}=_(t,b(o.y-c,e),e.thick),f=l**5,p=h(e.seconds*.45+t*1.9)*5*(1-l);o.x=A(s.x+p,r.x,l)+u*f,o.z=d*f}},S=(e,{at:t,top:n,bottom:r,from:i})=>(a,o,s)=>{let c=A(n,r,o),{aside:l,up:u}=_(a,b(c-i,e),e.thick),d=(t(c+1)-t(c-1))/2,f=l/Math.hypot(1,d);s.x=t(c)+f,s.y=c-d*f,s.z=u},C=(e,t,n,r=Math.abs(n.y-t.y)>Math.abs(n.x-t.x))=>(i,a,o)=>{let{aside:s,up:c}=_(i,b(a*Math.hypot(n.x-t.x,n.y-t.y),e),e.thick);o.x=A(t.x,n.x,r?j(a):a)+(r?s:0),o.y=A(t.y,n.y,r?a:j(a))+(r?0:s),o.z=c},w={x:0,y:0,z:0},T=({shape:e},t,n)=>(e(t,n,w),w),E=({points:e,looks:t},n,r,i)=>{for(let a=0;a<7;a++){let[o,s,c,l]=[0,0,0,0];for(let t=0;t<300;t++){let n=T(r,a,t/299);o+=t===0?0:Math.hypot(n.x-s,n.y-c,n.z-l),{x:s,y:c,z:l}=n,e.set([s,c,l,o],(a*300+t)*4)}let{thick:u,lit:d}=r.look?.(a)??{thick:1,lit:1},f=j(i*1.6-a/7*.6)*1.01;t.set([u*n.thick,d,f,n.seconds*.55+a*1.4],a*4)}},D=e=>{let{scrollY:t,innerHeight:n}=window,r=document.body.offsetHeight-e.clientHeight,i=Math.max(0,Math.min(r,Math.round(t-(e.clientHeight-n)/2)));return e.style.transform=`translateY(${i}px)`,t-i},e=e=>{let t=getComputedStyle(document.documentElement),n=p(e,Array.from({length:7},(e,n)=>t.getPropertyValue(`--strand-${n}`).trim()),t.getPropertyValue(`--stage`).trim());return{begin:({width:t,height:r})=>{n?.begin({width:t,height:r,below:D(e)})},draw:(e,t,r)=>{n&&(E(n,e,t,r),n.draw())}}},k=e=>{let{clientWidth:t,clientHeight:n}=document.documentElement;return{width:t,height:n,isNarrow:t<860&&t<n,thick:Math.min(t*.0016+1.9,n*.0055),seconds:a()?0:e,spin:a()?0:e*.3}},t=(e,t)=>{let n=performance.now(),r=new Map,i=o=>{requestAnimationFrame(i);let s=(o-n)/1e3,c=k(s),l=t.filter(({section:e})=>{let{top:t,bottom:n}=e.getBoundingClientRect();return t<c.height&&n>0});if(l.length!==0){e.begin(c);for(let t of l){let{top:n,bottom:i}=t.section.getBoundingClientRect();!r.has(t)&&n<c.height*.7&&i>c.height*.3&&r.set(t,s);let o=s-(r.get(t)??s),l=t.at(c);e.draw(c,l,a()||t.isWhole?1:o/2.4)}}};requestAnimationFrame(i)},n=()=>{let e=s(`.agents`),t=s(`.deeds`,e),n=[...t.querySelectorAll(`li`)],r=n.map(e=>s(`button`,e)),i=s(`.sights`,e),a=[...i.querySelectorAll(`figure`)],o=0,c=e=>{o=e,r.forEach((t,r)=>{t.setAttribute(`aria-pressed`,String(r===e)),n[r].dataset.is=a[r].dataset.is=r===e?`here`:`away`})};return r.forEach((e,t)=>{e.addEventListener(`click`,()=>{c(t)})}),c(0),{section:e,at:e=>{let n={...e,thick:e.thick*.7},a=r[o].getBoundingClientRect(),s=i.getBoundingClientRect();if(s.left<a.right){let e=s.left+s.width/2;return{shape:C(n,{x:e,y:t.getBoundingClientRect().bottom},{x:e,y:s.top+20})}}let c=a.top+a.height/2;return{shape:C(n,{x:a.right-12,y:c},{x:s.left+20,y:c})}}}},r=()=>{let e=s(`.compare`),t=s(`input`,e),n=()=>{e.style.setProperty(`--shown`,`${t.valueAsNumber}%`)};t.addEventListener(`input`,n),n()},N=`mohammad-dwairi/strander`,P=()=>{let e=s(`dialog`),t=s(`.get`,e),[n,r]=[`.version`,`.size`].map(t=>s(t,e)),i=!1,a=async()=>{i=!0;let e=await(await fetch(`https://api.github.com/repos/${N}/releases/latest`)).json(),a=e.assets.find(({name:e})=>e.endsWith(`.dmg`));a?.browser_download_url.startsWith(`https://github.com/${N}/releases/download/`)&&(t.href=a.browser_download_url,n.textContent=e.tag_name.replace(/^v/,``),r.textContent=`${Math.round(a.size/1e6)} MB`)};document.querySelectorAll(`[data-download]`).forEach(t=>{t.addEventListener(`click`,t=>{t.preventDefault(),e.dataset.state=`asks`,e.showModal(),i||a().catch(()=>{})})}),t.addEventListener(`click`,()=>{e.dataset.state=`gets`,s(`.done`,e).focus()}),e.querySelectorAll(`[data-close]`).forEach(t=>{t.addEventListener(`click`,()=>{e.close()})}),e.addEventListener(`click`,({target:t})=>{t===e&&e.close()})},ee=()=>{let e=s(`.inside`),t=s(`.slides`,e),n=[...t.children],r=[...e.querySelectorAll(`.kinds button`)],i=[...e.querySelectorAll(`.said p`)],[o,c]=[`before`,`next`].map(t=>s(`[data-go="${t}"]`,e)),l=-1,u=e=>{e!==l&&(l=e,n.forEach((t,n)=>{t.dataset.is=n===e?`here`:`away`}),r.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))}),i.forEach((t,n)=>{t.dataset.is=n===e?`here`:`away`}),o.disabled=e===0,c.disabled=e===n.length-1)},d=e=>{let{offsetLeft:r,offsetWidth:i}=n[e];return r+i/2-t.clientWidth/2},f=e=>{t.scrollTo({left:d(O(e,0,n.length-1)),behavior:a()?`instant`:`smooth`})},p=()=>{let e=n.map((e,n)=>Math.abs(d(n)-t.scrollLeft));u(e.indexOf(Math.min(...e)))};t.addEventListener(`scroll`,p,{passive:!0}),r.forEach((e,t)=>{e.addEventListener(`click`,()=>{f(t)})}),o.addEventListener(`click`,()=>{f(l-1)}),c.addEventListener(`click`,()=>{f(l+1)}),n.forEach((e,t)=>{e.addEventListener(`click`,()=>{f(t)})}),p()},te=()=>{let e=s(`.act.last`),t=s(`.tile`,e);return{section:e,at:e=>{let{left:n,top:r,width:i}=t.getBoundingClientRect();return{shape:y(e,{x:n+i/2,y:r+i/2,radius:i*.86})}}}},ne=()=>{let e=new Map([...document.querySelectorAll(`.bar nav a`)].map(e=>[e.hash.slice(1),e])),t=new IntersectionObserver(t=>{for(let{target:n,isIntersecting:r}of t){let t=e.get(n.id);r?t?.setAttribute(`aria-current`,`true`):t?.removeAttribute(`aria-current`)}},{rootMargin:`-50% 0px`});for(let n of e.keys()){let e=document.getElementById(n);e&&t.observe(e)}},F=.46,I=68,L=()=>{let e=s(`.bar`),t=s(`.open [data-download]`),n=()=>{e.toggleAttribute(`data-is-first`,t.getBoundingClientRect().bottom>I)};new IntersectionObserver(n,{rootMargin:`-${I}px 0px 0px`}).observe(t),n()},R=()=>{L();let e=s(`.bar .name`),t=s(`.mark`,e),n=s(`.room-of-name`);if(a())return;document.documentElement.dataset.name=`moves`;let[r,i]=[0,0],o=()=>{let e=n.offsetHeight===0?0:1-O(window.scrollY/i);t.style.transform=`translate(${r*e}px, ${i*e}px) scale(${A(F,1,e)})`},c=CSS.supports(`animation-timeline`,`scroll()`),l=()=>{let a=e.getBoundingClientRect(),s=n.getBoundingClientRect();r=s.left+(s.width-t.offsetWidth)/2-a.left,getComputedStyle(n).textAlign!==`center`&&(r=s.left-a.left),i=Math.max(1,s.top+window.scrollY-a.top),c?(t.style.setProperty(`--x`,`${r}px`),t.style.setProperty(`--y`,`${i}px`)):o()};c||window.addEventListener(`scroll`,o,{passive:!0}),new ResizeObserver(l).observe(document.body),document.fonts.ready.then(l),l()},z=[1,0,2,3,5],B=[[.3,.72],[.12,.4],[.51,.52],[.7,.8],[.42,.24],[.9,.44],[.63,.24]],V=[[.72,.13],[.24,.26],[.64,.42],[.27,.6],[.06,.1],[.7,.78],[.94,.2]],H=()=>{let e=s(`.notes`),t=[...e.querySelectorAll(`li`)],n=s(`.wound .tile`),r=({width:t,isNarrow:n})=>{let{top:r,height:i}=e.getBoundingClientRect();return(n?V:B).map(([e,n])=>({x:e*t,y:r+n*i}))};return{section:s(`.open`),at:i=>{let a=r(i),{top:o}=e.getBoundingClientRect();t.forEach((e,t)=>{let{x:n,y:r}=a[z[t]];e.style.translate=`calc(${n+Math.sin(i.seconds*.45+z[t]*1.9)*5}px - 50%) ${r-o-3}px`});let c=n.getBoundingClientRect(),l={x:c.left+c.width/2,top:c.top,bottom:c.bottom};return{shape:x(i,i.isNarrow?o-i.height:s(`.open`).getBoundingClientRect().top,a,l)}}}},U=[[`Claude Code`,`Working`,`I read the plan and took PAY-12. The basket is kept for a day now, and I wrote down why.`],[`Codex`,`Working`,`I read the same plan, and what Claude Code wrote. I go on with PAY-12, where it stopped.`],[`Claude Desktop`,`Finished`,`You asked why the price is kept. It is in the plan, under “What we decided”.`],[`Your own app`,`Connected`,`I speak MCP, so I find the same plan, the same board and the same decisions.`]],W=()=>{let e=s(`.switch`),t=s(`.desk .card`,e),[n,r,i]=[`b`,`.state`,`.says`].map(e=>s(e,t)),a=s(`.apps ul`,e),c=[...e.querySelectorAll(`li button`)],l=o(0),u=0,d=e=>{u=e,c.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))}),[n.textContent,r.textContent,i.textContent]=U[e],t.classList.remove(`comes`),t.offsetWidth,t.classList.add(`comes`)};return c.forEach((e,t)=>{e.addEventListener(`click`,()=>{t!==u&&d(t)})}),d(0),{section:e,at:e=>{let n={...e,thick:e.thick*.7},{left:r,right:i,top:o}=t.getBoundingClientRect(),s=l(c[u].offsetLeft+c[u].offsetWidth/2)+a.getBoundingClientRect().left;return{shape:C(n,{x:s,y:a.getBoundingClientRect().bottom-12},{x:O(s,r+60,i-60),y:o+20},!0)}}}},G=[`.slides`,`.sights`,`.desk .paper`,`.tour .frame`,`.compare`],K=540,q=()=>{let e=G.map(e=>s(e)),t=s(`.kinds`),n=n=>{let r=n.getBoundingClientRect(),{left:i,width:a}=t.getBoundingClientRect();return n===e[0]?new DOMRect(i,r.top,a,r.height):r};return e.slice(1).map((t,r)=>{let i=e[r],a=()=>[n(i),n(t)];return{section:{getBoundingClientRect:()=>{let[e,t]=a();return new DOMRect(0,e.top,1,t.bottom-e.top)}},isWhole:!0,at:e=>{let t=e.width<860,n={...e,thick:e.thick*(t?.62:.8)},[r,i]=a(),o=t?10:n.width/2+Math.min(K,n.width*.38),s=({left:e,right:n})=>t?e+36:Math.min(o,n-60),c=t?56:130,[l,u]=[r.bottom-50,i.top+60];return{shape:S(n,{at:e=>A(s(r),o,j((e-r.bottom+20)/c))+A(0,s(i)-o,j((e-i.top+c)/(c+20))),top:l,bottom:u,from:l})}}}})},J=(e,t)=>{let n=s(`.pointer`,e),r=s(`.plays`),i=s(`.words-of-step`,e),o=!1,c=!1,l=0,u=()=>{let{target:r,rest:i}=t(),a=e.getBoundingClientRect(),{left:o,top:s,width:c,height:d}=r.getBoundingClientRect();n.style.translate=`${o+Math.min(c/2,90)-a.left}px ${s+d/2-a.top}px`,l=window.setTimeout(()=>{n.classList.remove(`presses`),n.offsetWidth,n.classList.add(`presses`),r.click(),l=window.setTimeout(u,i)},1020)},d=()=>{clearTimeout(l),e.toggleAttribute(`data-plays`,o),r.textContent=o?`Pause`:`Play`,i.setAttribute(`aria-live`,o?`off`:`polite`),o&&c&&(l=window.setTimeout(u,900))},f=e=>{e.isTrusted&&o&&(o=!1,d())};e.addEventListener(`pointerdown`,f),e.addEventListener(`keydown`,f),r.addEventListener(`click`,()=>{o=!o,d()}),new IntersectionObserver(([e])=>{c=e.isIntersecting,d()},{threshold:.35}).observe(e),o=!a(),d()},Y={"checkout/price.ts":`import { get, kept } from '../net'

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
+}`},X=[{title:`How a price is found`,text:`A basket asks for its price once and keeps it. This is the way of one price, from the first question until the basket is paid.`,size:`4 steps, 2 files`,steps:[{title:`The answer is kept for an hour`,text:`Whoever comes back finds the same price, because [it is kept]. The number is in minutes, and the plan says a day. This is the line to change.`,file:`checkout/price.ts`,lines:[4,4]},{title:`A known price comes back at once`,text:`The basket is asked first. If it [has a total], nobody waits, and the shop hears nothing.`,file:`checkout/price.ts`,lines:[5,7]},{title:`Only then the shop is asked`,text:`This is [the one request] that is left. Before, there were three, and each waited for the one before.`,file:`checkout/price.ts`,lines:[8,9]},{title:`A paid basket is forgotten`,text:`Once the card is charged, [its price goes], so the next basket begins anew.`,file:`checkout/pay.ts`,lines:[5,6]}]},{title:`Where to start in the shop`,text:`Three files say most of what you have to know before you change something here.`,size:`3 steps, 3 files`,steps:[{title:`Every page has its line here`,text:`What a person can open is in [one list]. Take the address from the browser, and you know the file to read.`,file:`routes.ts`,lines:[4,9]},{title:`Money is always in cents`,text:`No amount has a point in it. It gets one [when it is shown], and nowhere else.`,file:`money.ts`,lines:[4,5]},{title:`The tests say what must hold`,text:`Read their names first. [This one] is the promise that people notice when it breaks.`,file:`checkout/pay.test.ts`,lines:[3,7]}]},{title:`Keep the price with the basket`,text:`Pull request 51 asks the shop for each price once. Read it in this order, and you have seen all that matters.`,size:`3 steps, 2 of 6 files`,steps:[{title:`What is new: an answer that stays`,text:`It looks for [an answer that is still good] before it asks anybody.`,file:`change:net/kept.ts`,lines:[5,8]},{title:`The price uses it`,text:`[The function] is the same as before, with that around it. The old line for the log is gone.`,file:`change:checkout/price.ts`,lines:[2,4]},{title:`What to look at twice`,text:`A total that is there is [never asked for again], also when the basket has changed since. Is that what we want?`,file:`change:checkout/price.ts`,lines:[5,7]}]}],re=/(?<comment>\/\*\*.*?\*\/)|(?<string>'[^']*'|`[^`]*`)|(?<keyword>\b(?:import|from|export|const|type|async|await|return|if|new)\b)|(?<number>\b\d+\b)|(?<call>\b\w+(?=\())/g,ie=(e,t)=>{let n=0;for(let r of t.matchAll(re)){e.append(t.slice(n,r.index));let i=document.createElement(`i`);i.className=Object.entries(r.groups??{}).find(([,e])=>e!==void 0)?.[0]??``,i.textContent=r[0],e.append(i),n=r.index+r[0].length}e.append(t.slice(n)||` `)},ae=e=>{let t=e.startsWith(`change:`),n=0;return Y[e].split(`
`).map(e=>{let r=document.createElement(`li`),i=t?e[0]:` `;i!==`-`&&n++,r.dataset.number=i===`-`?``:String(n),(i===`+`||i===`-`)&&(r.dataset.kind=i===`+`?`added`:`removed`);let a=document.createElement(`code`);return ie(a,t?e.slice(1):e),r.append(a),r})},oe=e=>{let t=s(`.thread`,e),[n,r]=[s(`path`,t),s(`rect`,t)],i=s(`.words-of-step`,e),a=s(`.code`,e),o=()=>{let o=i.querySelector(`u`)?.getClientRects(),s=a.querySelectorAll(`[data-is="lit"]`),c=o?.[o.length-1],l=e.dataset.is===`step`&&c!==void 0&&s.length>0;if(t.toggleAttribute(`data-away`,!l),!l)return;let{left:u,top:d}=e.getBoundingClientRect(),f=i.getBoundingClientRect(),p=a.getBoundingClientRect(),m=s[0].getBoundingClientRect().top-d,h=s[s.length-1].getBoundingClientRect().bottom-d,g=p.left-u;r.setAttribute(`x`,String(g)),r.setAttribute(`y`,String(m)),r.setAttribute(`height`,String(h-m));let _=p.left>=f.right,v=f.right-u,[y,b,x]=[c.right-u,c.bottom-d+3,(m+h)/2],S=(g-v)*.6;n.setAttribute(`d`,_?`M${y} ${b}H${Math.max(v,y)}C${v+S} ${b} ${g-S} ${x} ${g} ${x}`:``)};return new ResizeObserver(o).observe(e),()=>{o(),t.classList.remove(`draws`),t.getBoundingClientRect(),t.classList.add(`draws`)}},Z=(e,t=``,n=``)=>{let r=document.createElement(e);return r.textContent=t,r.className=n,r},Q=e=>{let t=Z(`p`),[n,r,i]=e.split(/[[\]]/);return t.append(n),r&&t.append(Z(`u`,r),i),t},$=e=>{e.classList.remove(`comes`),e.offsetWidth,e.classList.add(`comes`)},se=(e,t)=>{let[n,r,i,a,o,c]=[`.name-of-tour`,`.words-of-step`,`.contents`,`.path`,`.code`,`.dots`].map(t=>s(t,e)),[l,u,d]=[`back`,`next`,`close`].map(t=>s(`[data-go="${t}"]`,e)),f=oe(e),p,m=0,h=``,g=({steps:e})=>{let{title:t,text:n,file:i,lines:s}=e[m-1];if(r.replaceChildren(Z(`h3`,t),Q(n)),h!==i){h=i;let[e,...t]=i.replace(`change:`,``).split(`/`).reverse();a.replaceChildren(Z(`b`,e),` ${[`shop`,`src`,...t.reverse()].join(`/`)}`),o.replaceChildren(...ae(i)),$(o)}[...o.children].forEach((e,t)=>{e.dataset.is=t+1>=s[0]&&t+1<=s[1]?`lit`:`dim`})},_=t=>{if(!p)return;m=O(t,0,p.steps.length),e.dataset.is=m===0?`opening`:`step`,n.textContent=m===0?``:p.title,[...c.children].forEach((e,t)=>{e.toggleAttribute(`data-was`,t<m);let n=s(`button`,e);t===m?n.setAttribute(`aria-current`,`step`):n.removeAttribute(`aria-current`)});let i=document.activeElement===l||document.activeElement===u;l.disabled=m===0,u.disabled=m===p.steps.length,i&&document.activeElement!==l&&document.activeElement!==u&&(l.disabled?u:l).focus({preventScroll:!0}),m===0?r.replaceChildren(Z(`h3`,p.title),Q(p.text),Z(`p`,p.size,`size-of-tour`)):g(p),$(r),f()},v=e=>{let t=Z(`button`);return t.type=`button`,t.addEventListener(`click`,()=>{_(e)}),t};return l.addEventListener(`click`,()=>{_(m-1)}),u.addEventListener(`click`,()=>{_(m+1)}),d.addEventListener(`click`,t),e.addEventListener(`keydown`,({key:e})=>{e===`ArrowRight`||e===`ArrowLeft`?_(m+(e===`ArrowRight`?1:-1)):e===`Escape`&&t()}),{open:e=>{p=e,h=``;let t=e.steps.map(({title:e})=>e);i.replaceChildren(...t.map((e,t)=>{let[n,r]=[Z(`li`),v(t+1)];return r.append(Z(`span`,String(t+1)),e),n.append(r),n})),c.replaceChildren(...[e.title,...t].map((e,t)=>{let[n,r]=[Z(`li`),v(t)];return r.setAttribute(`aria-label`,e),r.title=e,n.append(r),n})),_(0)},next:u,close:d}};R(),ne(),P(),ee(),r(),(()=>{let e=s(`.tour .frame`),t=s(`.project`,e),n=[...t.querySelectorAll(`button`)],r=s(`.shown-tour`,e),i=0,a=()=>{e.dataset.is=`project`,r.inert=!0,t.inert=!1},o=se(r,()=>{let e=r.contains(document.activeElement);a(),e&&n[i].focus({preventScroll:!0})});n.forEach((n,a)=>{n.addEventListener(`click`,()=>{i=a;let n=t.contains(document.activeElement);e.dataset.is=`tour`,r.inert=!1,t.inert=!0,o.open(X[a]),n&&o.next.focus({preventScroll:!0})})}),a(),J(e,()=>e.dataset.is===`project`?{target:n[i],rest:1200}:o.next.disabled?(i=(i+1)%X.length,{target:o.close,rest:5200}):{target:o.next,rest:4600})})(),t(e(s(`.strands`)),[H(),...q(),n(),W(),te()]);