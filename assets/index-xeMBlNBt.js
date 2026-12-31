(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var e=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),t=(e,t,n)=>e+(t-e)*n,n=t=>{let n=e(t);return n*n*(3-2*n)},r=t=>{let n=e(t);return n**3*(n*(n*6-15)+10)},i=window.matchMedia(`(prefers-reduced-motion: reduce)`),a=()=>i.matches,o=e=>{let n=e,r=0;return e=>{let i=performance.now(),o=Math.min((i-r)/1e3,.1);return r=i,n=a()||Math.abs(e-n)<.001?e:t(n,e,1-Math.exp(-8*o))}},s=(e,t=document)=>{let n=t.querySelector(e);if(!n)throw Error(`The page has no ${e}.`);return n},c=()=>{let e=s(`.try`),[t,n,r]=[`.state`,`.done`,`.text`].map(t=>s(t,e)),i=s(`.undo`,e),a=[...e.querySelectorAll(`[data-answer]`)],o=s(`.written`,e);o.inert=!0;for(let s of a)s.addEventListener(`click`,()=>{r.textContent=s.dataset.answer??``,e.dataset.state=`wrote`,t.textContent=`Finished`,n.textContent=`You said: ${s.textContent.trim()}. It is in the document now.`,o.inert=!1,i.focus({preventScroll:!0})});i.addEventListener(`click`,()=>{e.dataset.state=`asks`,t.textContent=`Waits for you`,n.textContent=``,o.inert=!0,a[0].focus({preventScroll:!0})})},l=()=>{let e=s(`.bar`),t=[...document.querySelectorAll(`.sheet`)],n=()=>{let n=e.offsetHeight/2,r=t.some(e=>{let{top:t,bottom:r}=e.getBoundingClientRect();return t<n&&r>n});e.dataset.on=r?`sheet`:`stage`};window.addEventListener(`scroll`,n,{passive:!0}),n()},u=()=>{let e=s(`.compare`),t=s(`input`,e),n=()=>{e.style.setProperty(`--shown`,`${t.valueAsNumber}%`)};t.addEventListener(`input`,n),n()},d=()=>{window.matchMedia(`(max-width: 600px)`).matches&&document.querySelectorAll(`.groups details`).forEach(e=>{e.open=!1})},f=`#version 300 es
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

vec4 at(int index) { return texelFetch(points, ivec2(clamp(index, 0, 219), gl_InstanceID), 0); }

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
  share = float(index) / 219.0 - look.z;
}`,p=`#version 300 es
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
}`,m=(e,t,n)=>{let r=e.createShader(t);if(!r)throw Error(`No shader.`);return e.shaderSource(r,n),e.compileShader(r),r},h=()=>{let e=[];for(let t=0;t<219;t++)for(let n=0;n<12;n++){let r=t*13+n;e.push(r,r+13,r+1,r+1,r+13,r+13+1)}return new Uint16Array(e)},g=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)/255),_=(e,t,n)=>{let r=e.getContext(`webgl2`,{alpha:!0,antialias:!0,premultipliedAlpha:!0}),i=r?.createProgram();if(!r||!i||(r.attachShader(i,m(r,r.VERTEX_SHADER,f)),r.attachShader(i,m(r,r.FRAGMENT_SHADER,p)),r.linkProgram(i),!r.getProgramParameter(i,r.LINK_STATUS)))return null;r.useProgram(i),r.bindVertexArray(r.createVertexArray());let a=h();r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,r.createBuffer()),r.bufferData(r.ELEMENT_ARRAY_BUFFER,a,r.STATIC_DRAW),r.bindTexture(r.TEXTURE_2D,r.createTexture()),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.NEAREST),r.enable(r.DEPTH_TEST),r.uniform3fv(r.getUniformLocation(i,`colours`),t.flatMap(g)),r.uniform3fv(r.getUniformLocation(i,`ground`),g(n));let o=r.getUniformLocation(i,`view`),s=r.getUniformLocation(i,`looks`),c=new Float32Array(6160),l=new Float32Array(28);return{points:c,looks:l,begin:({width:t,height:n,below:i})=>{let a=Math.min(window.devicePixelRatio,2),[s,c]=[Math.round(t*a),Math.round(e.clientHeight*a)];(e.width!==s||e.height!==c)&&(e.width=s,e.height=c),r.viewport(0,0,s,c),r.clear(r.COLOR_BUFFER_BIT|r.DEPTH_BUFFER_BIT),r.uniform4f(o,t,n,e.clientHeight,i)},draw:()=>{r.texImage2D(r.TEXTURE_2D,0,r.RGBA32F,220,7,0,r.RGBA,r.FLOAT,c),r.uniform4fv(s,l),r.drawElementsInstanced(r.TRIANGLES,a.length,r.UNSIGNED_SHORT,0,7)}}},{PI:v,sin:y,cos:b}=Math,x=(e,t,n)=>{let r=t+(e-1)*(v/3),i=e===0?0:2*n;return{aside:b(r)*i,up:y(r)*i}},S=({width:e,height:n,isNarrow:i,seconds:a},o,s)=>(c,l,u)=>{let d=s[c],f=y(a*.45+c*1.9)*5,p=a*.09;if(i){let r=(c-3)*n*.016*b(l*v*1.4+p);u.x=t(e*1.3,d.x+f,y(l*v/2)**1.4),u.y=t(o+n*.76+r,d.y,l**2.2),u.z=(c-3)*14*y(l*v)*y(l*v*1.4+p);return}let m=t(o-n*.15,d.y,l),h=(m-o)/n,g=h*v+c*.16+p+.6,_=(c-3)*e*.042,x=r((m-o-n*.62)/(d.y-o-n*.66));u.x=t(e*(.79+.085*y(h*v+1.3+p*.7))+_*b(g),d.x+f,x),u.y=m,u.z=_*y(g)*1.6*(1-x)},C=({width:e,height:n,isNarrow:i,thick:a,spin:o},s)=>(c,l,u)=>{let d=t(-.12*e,1.12*e,l),f=r((s.x-a*2-d)/(e*.56)),{aside:p,up:m}=x(c,d/(a*5.2)-o,a),h=(1-f)**6;u.x=d,u.y=s.y+p*h+(c-3)*n*(i?.075:.13)*f,u.z=m*h},w=({thick:e,spin:t},{x:n,y:r,radius:i})=>(a,o,s)=>{let c=o*v*2.006,{aside:l,up:u}=x(a,c*7-t,e);s.x=n+b(c)*(i+l),s.y=r+y(c)*(i+l),s.z=u},T=(e,r,i)=>{let a=w(e,r);return(o,s,c)=>{o>0?a(o,s,c):(e.isNarrow?(c.x=t(t(i.x,e.width*.92,n(s*3)),r.x,n(s*2-1)),c.y=t(i.y,r.y,n(s*1.25-.2))):(c.x=t(i.x,r.x,s),c.y=t(i.y,r.y,n(s*1.1))+y(s*v*2+e.seconds*.6)*4*(1-s)*s*4),c.z=-e.thick*3*n(s*3-2))}},E=({thick:e,spin:r},i,a,o,s)=>(c,l,u)=>{let d=i.x+(c-3)*e*2.2,f=t(o,s,c/6),p=a-d,m=Math.max(0,i.y-f-p),h=l*(m+p*v/2),{aside:g,up:_}=x(c,h/(e*5.2)-r,e),S=n((m-h)/(e*34)),C=Math.max(0,h-m)/p;u.x=t(d,i.x+g,S)+p*(1-b(C)),u.y=i.y-Math.min(h,m)-p*y(C),u.z=_*S},D={x:0,y:0,z:0},O=({shape:e},t,n)=>(e(t,n,D),D),k=({points:e,looks:t},r,i,a)=>{for(let o=0;o<7;o++){let[s,c,l,u]=[0,0,0,0];for(let t=0;t<220;t++){let n=O(i,o,t/219);s+=t===0?0:Math.hypot(n.x-c,n.y-l,n.z-u),{x:c,y:l,z:u}=n,e.set([c,l,u,s],(o*220+t)*4)}let{thick:d,lit:f}=i.look?.(o)??{thick:1,lit:1},p=n(a*1.6-o/7*.6)*1.01;t.set([d*r.thick,f,p,r.seconds*.55+o*1.4],o*4)}},A=e=>{let{scrollY:t,innerHeight:n}=window,r=document.body.offsetHeight-e.clientHeight,i=Math.max(0,Math.min(r,Math.round(t-(e.clientHeight-n)/2)));return e.style.transform=`translateY(${i}px)`,t-i},j=e=>{let t=getComputedStyle(document.documentElement),n=_(e,Array.from({length:7},(e,n)=>t.getPropertyValue(`--strand-${n}`).trim()),t.getPropertyValue(`--stage`).trim());return{begin:({width:t,height:r})=>{n?.begin({width:t,height:r,below:A(e)})},draw:(e,t,r)=>{n&&(k(n,e,t,r),n.draw())}}},M=e=>{let{clientWidth:t,clientHeight:n}=document.documentElement;return{width:t,height:n,isNarrow:t<860&&t<n,thick:Math.min(t*.0016+1.9,n*.0055),seconds:a()?0:e,spin:a()?0:e*.3}},N=(e,t)=>{let n=performance.now(),r=new Map,i=o=>{requestAnimationFrame(i);let s=(o-n)/1e3,c=M(s),l=t.filter(({section:e})=>{let{top:t,bottom:n}=e.getBoundingClientRect();return t<c.height&&n>0});if(l.length!==0){e.begin(c);for(let t of l){let{top:n,bottom:i}=t.section.getBoundingClientRect();!r.has(t)&&n<c.height*.7&&i>c.height*.3&&r.set(t,s);let o=s-(r.get(t)??s),l=t.at(c);e.draw(c,l,a()?1:o/2.4)}}};requestAnimationFrame(i)},P=()=>{let e=s(`.act.last`),t=s(`.tile`,e);return{section:e,at:e=>{let{left:n,top:r,width:i}=t.getBoundingClientRect();return{shape:w(e,{x:n+i/2,y:r+i/2,radius:i*.86})}}}},F=[1,0,2,3,5],I=[[.32,.72],[.12,.42],[.53,.46],[.74,.78],[.43,.3],[.9,.5],[.64,.34]],L=[[.72,.13],[.24,.26],[.64,.4],[.27,.56],[.06,.1],[.7,.72],[.94,.2]],R=()=>{let e=s(`.act.open`),t=s(`.notes`,e),n=[...t.querySelectorAll(`li`)],r=({width:e,isNarrow:n})=>{let{top:r,height:i}=t.getBoundingClientRect();return(n?L:I).map(([t,n])=>({x:t*e,y:r+n*i}))};return{section:e,at:i=>{let a={shape:S(i,e.getBoundingClientRect().top,r(i))},{top:o}=t.getBoundingClientRect();return n.forEach((e,t)=>{let{x:n,y:r}=((e,t)=>({...O(e,t,1)}))(a,F[t]);e.style.translate=`calc(${n}px - 50%) ${r-o-3}px`}),a}}},z=()=>{let e=s(`.act.switch`),t=s(`.tile`,e),n=[...e.querySelectorAll(`li button`)],[r,i]=[o(0),o(0)],a=0,c=e=>{a=e,n.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))})};return n.forEach((e,t)=>{e.addEventListener(`click`,()=>{c(t)})}),c(0),{section:e,at:e=>{let{left:o,top:s,width:c}=t.getBoundingClientRect(),l=n[a].getBoundingClientRect(),u={x:o+r(l.right+16-o),y:s+i(l.top+l.height/2-s)};return{shape:T(e,{x:o+c/2,y:s+c/2,radius:c*.86},u)}}}},B=()=>{let t=s(`.act.tour`),n=s(`.file`,t),r=[...t.querySelectorAll(`.steps li`)],i=[...t.querySelectorAll(`.code li`)],a=[...t.querySelectorAll(`.dots span`)],c=s(`[data-go="back"]`,t),l=s(`[data-go="next"]`,t),[u,d]=[o(0),o(0)],f=0,p=[],m=t=>{f=e(t,0,r.length-1);let[n,o]=(r[f].dataset.lines??`1 1`).split(` `).map(Number);p=i.slice(n-1,o),r.forEach((e,t)=>{e.dataset.is=t===f?`here`:`away`}),i.forEach(e=>{e.dataset.is=p.includes(e)?`lit`:`dim`}),a.forEach((e,t)=>{e.dataset.is=t<f?`before`:t===f?`here`:`after`}),c.disabled=f===0,l.textContent=f===r.length-1?`Start again`:`Next step`},h=()=>{m(f-1),c.disabled&&l.focus({preventScroll:!0})};return c.addEventListener(`click`,h),l.addEventListener(`click`,()=>{m(f===r.length-1?0:f+1)}),t.addEventListener(`keydown`,({key:e})=>{e===`ArrowRight`?m(f+1):e===`ArrowLeft`&&h()}),m(0),{section:t,at:e=>{let{left:r,top:i}=n.getBoundingClientRect(),a=p[0].getBoundingClientRect(),o=p[p.length-1].getBoundingClientRect(),s=(a.top+o.bottom)/2,c=Math.max((o.bottom-a.top)/2-e.thick*2,e.thick*6.6),l=i+u(s-c-i),f=i+d(s+c-i);return{shape:E(e,{x:r-Math.max(18,e.width*.035),y:t.getBoundingClientRect().bottom+60},r+6,l,f)}}}},V=()=>{let e=s(`.act.winds`),t=s(`.tile`,e);return{section:e,at:e=>{let{left:n,top:r,width:i,height:a}=t.getBoundingClientRect();return{shape:C(e,{x:n+i/2,y:r+a/2})}}}},H=[1,2,3,6,4,0,5],U=(e,r,i)=>{let{left:a,top:o,width:s,height:c}=i.getBoundingClientRect(),[l,u]=[[],[]],{bottom:d}=r.getBoundingClientRect();return H.forEach((t,n)=>{if(d<o){let r=a+s*(n+.5)/e.length;l[t]={x:r,y:d+10},u[t]={x:r,y:o+20};return}let r=e[n].getBoundingClientRect();l[t]={x:r.right+14,y:r.top+r.height/2},u[t]={x:a+24,y:o+c/2+(n-3)*c*.07}}),((e,r)=>(i,a,o)=>{let[s,c]=[e[i],r[i]],l=s.x===c.x;o.x=t(s.x,c.x,a),o.y=t(s.y,c.y,l?a:n(a*1.15)),o.z=0})(l,u)};c(),u(),d(),l(),N(j(s(`.strands`)),[R(),V(),(()=>{let e=s(`.act.within`),n=s(`.window`,e),r=s(`.kinds`,e),i=[...e.querySelectorAll(`.kinds button`)],a=[...e.querySelectorAll(`.views picture`)],c=i.map((e,t)=>o(Number(t===0))),l=0,u=e=>{a.forEach((t,n)=>{t.dataset.is=n===e?`here`:n===l?`before`:`away`}),i.forEach((t,n)=>{t.setAttribute(`aria-pressed`,String(n===e))}),l=e};return i.forEach((e,t)=>{e.addEventListener(`click`,()=>{t!==l&&u(t)})}),u(0),{section:e,at:()=>{let e=c.map((e,t)=>e(Number(t===l)));return{shape:U(i,r,n),look:n=>{let r=e[H.indexOf(n)];return{thick:t(.55,1,r),lit:t(.4,1,r)}}}}}})(),B(),z(),P()]);