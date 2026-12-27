(function(){
  const KEY="supremeBeautyFavorites";
  function safeImage(value){if(typeof value!=="string"||!value.trim()||value.length>2048)return"";try{const url=new URL(value,window.location.origin);return url.protocol==="https:"||url.protocol==="http:"?url.href:""}catch(e){return""}}
  function read(){try{const value=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(value)?value.slice(0,100).filter(item=>item&&typeof item.id==="string"&&item.id.trim()&&item.id.length<=120&&typeof item.name==="string"&&item.name.trim()&&item.name.length<=160).map(item=>({id:item.id,name:item.name,detail:typeof item.detail==="string"?item.detail.slice(0,240):"",image:safeImage(item.image)})):[]}catch(e){return[]}}
  function write(items){try{localStorage.setItem(KEY,JSON.stringify(items))}catch(e){}}
  function add(item){const items=read();if(!items.some(x=>x.id===item.id)){items.push(item);write(items)}document.dispatchEvent(new CustomEvent("supremebeauty:favorites-updated",{detail:{items}}))}
  document.querySelectorAll("[data-favorite-id]").forEach(button=>{
    const image=button.closest(".home-product-art")?.querySelector("img")?.getAttribute("src")||"";
    const item={id:button.dataset.favoriteId,name:button.dataset.favoriteName,detail:button.dataset.favoriteDetail||"",image};
    const sync=()=>{const saved=read().some(x=>x.id===item.id);button.classList.toggle("is-saved",saved);button.textContent=saved?"♥":"♡";button.setAttribute("aria-pressed",String(saved));button.setAttribute("aria-label",(saved?"Remove ":"Add ")+item.name+" "+(saved?"from":"to")+" favorites")};
    sync();
    button.addEventListener("click",()=>{const items=read();if(items.some(x=>x.id===item.id)){write(items.filter(x=>x.id!==item.id))}else{add(item)}sync()});
  });
  const grid=document.getElementById("favorite-grid");if(!grid)return;
  const empty=document.getElementById("empty-state"),count=document.getElementById("count");
  function render(){
    const items=read();count.textContent=items.length+" saved "+(items.length===1?"item":"items");empty.hidden=items.length>0;grid.hidden=items.length===0;grid.replaceChildren();
    items.forEach(item=>{
      const card=document.createElement("article");card.className="favorite-card";
      if(item.image){const img=document.createElement("img");img.className="favorite-art";img.src=item.image;img.alt=item.name||"Saved style";img.loading="lazy";img.style.width="100%";img.style.objectFit="cover";card.append(img)}
      else{const art=document.createElement("div");art.className="favorite-art";art.textContent=(item.name||"S").trim().charAt(0).toUpperCase();card.append(art)}
      const info=document.createElement("div");info.className="favorite-info";const detail=document.createElement("small");detail.textContent=item.detail||"Saved to your edit";const title=document.createElement("h2");title.textContent=item.name||"Saved style";const remove=document.createElement("button");remove.type="button";remove.className="remove-favorite";remove.textContent="Remove from favorites";remove.addEventListener("click",()=>{write(read().filter(x=>x.id!==item.id));document.dispatchEvent(new CustomEvent("supremebeauty:favorites-updated",{detail:{items:read()}}));render()});info.append(detail,title,remove);card.append(info);grid.append(card);
    });
  }
  document.addEventListener("supremebeauty:favorites-updated",render);render();
})();