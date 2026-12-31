/**
 * The hosting's own protection sometimes answers a request itself, with a page that wants to see a real browser.
 * Such a request never reached the show, so asking again is always safe, and it nearly always gets through.
 */
export async function sturdy(url: string, init?: RequestInit): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, init)
    if (i >= 5 || !r.headers.get('x-vercel-mitigated')) return r
    await new Promise(x => setTimeout(x, 120 + i * 120))
  }
}

/**
 * Runs before everything else on every page. A script or a style that didn't arrive leaves a dark, empty screen for good.
 * So it is fetched again until it is there, and then the page starts again. A picture is just asked for again.
 */
export const HEAL = `(function(){var seen={},open=0;
function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
function again(){try{var k='heal',a=JSON.parse(sessionStorage.getItem(k)||'[]').filter(function(t){return Date.now()-t<120000});if(a.length>7)return;a.push(Date.now());sessionStorage.setItem(k,JSON.stringify(a))}catch(e){return}location.reload()}
async function get(u){open++;for(var i=0;i<14;i++){try{var r=await fetch(u,{cache:'reload'});if(r.ok){await r.blob();break}}catch(e){}await wait(200+i*150)}open--;await wait(250);if(!open)again()}
addEventListener('error',function(e){var t=e.target;if(!t||!t.tagName)return;
if(t.tagName==='IMG'){var n=+(t.dataset.again||0),s=t.currentSrc||t.src;if(n>5||s.indexOf(location.origin)!==0)return;t.dataset.again=n+1;setTimeout(function(){if((t.currentSrc||t.src)===s)t.src=s},250+n*400);return}
var u=t.tagName==='SCRIPT'?t.src:t.tagName==='LINK'&&t.rel==='stylesheet'?t.href:'';if(!u||u.indexOf(location.origin)!==0||seen[u])return;seen[u]=1;get(u)},true)})()`
