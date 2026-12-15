const $=id=>document.getElementById(id);
function readBag(){try{const items=JSON.parse(localStorage.getItem("supremeBeautyBag")||"[]");return Array.isArray(items)?items:[]}catch(e){return[]}}
function writeBag(items){try{localStorage.setItem("supremeBeautyBag",JSON.stringify(items))}catch(e){}}
function renderBag(){
 const items=readBag(),count=items.reduce((sum,item)=>sum+(Number(item.quantity)||0),0);
 $("item-count").textContent=count+" "+(count===1?"item":"items");
 $("summary-items").textContent=count;
 $("header-bag-count").textContent=count;
 $("empty-bag").hidden=items.length>0;
 $("basket-items").innerHTML="";
 items.forEach(item=>{
  const template=$("basket-product-template").content.cloneNode(true),article=template.querySelector(".product");
  const image=article.querySelector(".product-image"),info=article.querySelector(".product-info"),end=article.querySelector(".product-end");
  if(item.image){image.innerHTML='<img src="'+item.image+'" alt="'+(item.alt||item.name)+'" style="width:100%;height:100%;object-fit:cover">';}
  else image.textContent=item.name.charAt(0);
  info.querySelector("h3").textContent=item.name;
  info.querySelector("p").textContent=item.detail||item.category||"Supreme Beauty selection";
  info.querySelector(".price").textContent="Price to be confirmed";
  end.querySelector("strong").textContent="—";
  const qty=end.querySelector(".qty span");qty.textContent=item.quantity||1;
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
function changeQuantity(id,delta){const items=readBag(),item=items.find(x=>x.id===id);if(!item)return;item.quantity=(Number(item.quantity)||1)+delta;writeBag(items.filter(x=>x.quantity>0));renderBag()}
function removeItem(id){writeBag(readBag().filter(x=>x.id!==id));renderBag()}
renderBag();