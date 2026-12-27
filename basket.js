const $=id=>document.getElementById(id);
function readBag(){try{const items=JSON.parse(localStorage.getItem("supremeBeautyBag")||"[]");return Array.isArray(items)?items.slice(0,100).filter(item=>item&&typeof item==="object"&&!Array.isArray(item)&&typeof item.id==="string"&&item.id.trim()&&item.id.length<=120).map(item=>({id:item.id,name:typeof item.name==="string"?item.name.slice(0,160):"Supreme Beauty selection",detail:typeof item.detail==="string"?item.detail.slice(0,240):"",category:typeof item.category==="string"?item.category.slice(0,80):"",alt:typeof item.alt==="string"?item.alt.slice(0,200):"",image:safeImageUrl(item.image),quantity:Math.min(99,Math.max(1,Math.floor(Number(item.quantity)||1)))})):[]}catch(e){return[]}}
function writeBag(items){try{localStorage.setItem("supremeBeautyBag",JSON.stringify(items))}catch(e){}}
function safeImageUrl(value){
 if(typeof value!=="string"||!value.trim())return null;
 try{const url=new URL(value,window.location.origin);if(url.protocol!=="https:"&&url.protocol!=="http:")return null;return url.href}catch(e){return null}
}
function renderBag(){
 const items=readBag(),count=items.reduce((sum,item)=>sum+(Math.max(0,Number(item.quantity)||0)),0);
 $("item-count").textContent=count+" "+(count===1?"item":"items");
 $("summary-items").textContent=count;
 $("header-bag-count").textContent=count;
 $("empty-bag").hidden=items.length>0;
 $("basket-items").replaceChildren();
 items.forEach(item=>{
  const template=$("basket-product-template").content.cloneNode(true),article=template.querySelector(".product");
  const image=article.querySelector(".product-image"),info=article.querySelector(".product-info"),end=article.querySelector(".product-end");
  const name=typeof item.name==="string"?item.name:"Supreme Beauty selection";
  const imageUrl=safeImageUrl(item.image);
  if(imageUrl){
   const img=document.createElement("img");
   img.src=imageUrl;
   img.alt=typeof item.alt==="string"?item.alt:name;
   img.loading="lazy";
   img.referrerPolicy="no-referrer";
   img.style.width="100%";img.style.height="100%";img.style.objectFit="cover";
   image.replaceChildren(img);
  }else image.textContent=name.charAt(0);
  info.querySelector("h3").textContent=name;
  info.querySelector("p").textContent=typeof item.detail==="string"?item.detail:(typeof item.category==="string"?item.category:"Supreme Beauty selection");
  info.querySelector(".price").textContent="Price to be confirmed";
  end.querySelector("strong").textContent="—";
  const qty=end.querySelector(".qty span");qty.textContent=Math.max(1,Number(item.quantity)||1);
  const buttons=end.querySelectorAll(".qty button");
  buttons[0].disabled=false;buttons[1].disabled=false;
  buttons[0].addEventListener("click",()=>changeQuantity(item.id,-1));
  buttons[1].addEventListener("click",()=>changeQuantity(item.id,1));
  const remove=end.querySelector(".remove");remove.disabled=false;remove.addEventListener("click",()=>removeItem(item.id));
  $("basket-items").appendChild(template);
 });
 $("shipping-message").textContent=count?"Your selection is in your bag.":"Your bag is ready when you are.";
 $("shipping-detail").textContent="Shipping is free on orders over $200";
 $("shipping-progress").style.width="0%";
 $("summary-total").textContent="To be confirmed";
}
function changeQuantity(id,delta){const items=readBag(),item=items.find(x=>x.id===id);if(!item)return;item.quantity=(Number(item.quantity)||1)+delta;writeBag(items.filter(x=>(Number(x.quantity)||0)>0));renderBag()}
function removeItem(id){writeBag(readBag().filter(x=>x.id!==id));renderBag()}
renderBag();
