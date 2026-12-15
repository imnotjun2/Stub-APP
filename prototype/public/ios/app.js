"use strict";

const frame = document.getElementById("stub-frame");
let observer;
let clockTimer;
const words = {
  brand:"Life archive",
  title:"Keep a little of life.",
  desc:"The same collection, with the feel of an iPhone.",
  enter:"Open the collection",
  note:"An iPhone 18 Pro-style web preview, not a native app or device simulator.",
  exit:"Back to Stub on the web",
  caption:"iPhone 18 Pro-style · Web preview"
};
const elements = Array.from(document.querySelectorAll("[data-text]")).map(el => ({el, zh:el.innerHTML}));

// The wrapper does not own an archive, session or cache. The iframe is the
// canonical app; mirror only its language and appearance for the surrounding frame.
function syncFrame() {
  observer?.disconnect();
  try {
    const html = frame.contentDocument?.documentElement;
    if (!html) return;
    const update = () => {
      const isEnglish = html.lang.toLowerCase().startsWith("en");
      if (html.dataset.stubTheme) document.documentElement.dataset.appearance = html.dataset.stubTheme;
      const theme = document.querySelector('meta[name="theme-color"]');
      if (theme) theme.content=html.dataset.stubTheme==="dark"?"#171511":"#f6f1e7";
      document.documentElement.lang = isEnglish ? "en" : "zh-CN";
      frame.title = isEnglish ? "Stub life archive" : "Stub 生活存根";
      elements.forEach(({el,zh})=>{
        if(isEnglish)el.textContent=words[el.dataset.text];
        else el.innerHTML=zh;
      });
      document.querySelector(".brand").setAttribute("aria-label",isEnglish?"Stub life archive, back to the web":"Stub 生活存根，返回网页版");
      document.querySelector(".preview").setAttribute("aria-label",isEnglish?"Interactive Stub preview":"Stub 可交互预览");
      document.title=isEnglish?"Stub life archive · iOS-style preview":"Stub 生活存根 · iOS 风格预览";
    };
    observer = new MutationObserver(update);
    observer.observe(html, {attributes:true, attributeFilter:["lang","data-stub-theme"]});
    update();
  } catch {
    // The embedded page remains operable even if browser frame observation is restricted.
  }
}
function updateClock() {
  const target=document.getElementById("device-clock");
  target.textContent=new Intl.DateTimeFormat("en-GB",{hour:"numeric",minute:"2-digit",hour12:false}).format(new Date());
}
frame.addEventListener("load",syncFrame);
syncFrame();
updateClock();
clockTimer=window.setInterval(updateClock,15_000);
addEventListener("pagehide",()=>window.clearInterval(clockTimer));
addEventListener("pageshow",()=>{window.clearInterval(clockTimer);updateClock();clockTimer=window.setInterval(updateClock,15_000);});
document.querySelector("[data-focus-app]").addEventListener("click",e=>{
  e.preventDefault();
  frame.focus();
});
