(() => {
  const {int,shuffle,reducedMotion,copy}=window.slemb;
  const el=id=>document.getElementById(id);
  const node=(tag,text,cls)=>{
    const item=document.createElement(tag);
    item.textContent=text;
    if(cls) item.className=cls;
    return item;
  };
  function report(id,text){
    const out=el(id);
    out.textContent=text;
    out.classList.remove("pop");
    void out.offsetWidth;
    out.classList.add("pop");
  }
  const ta=el("wheel-options"),disc=el("wheel-disc"),spin=el("wheel-spin"),remove=el("wheel-remove");
  const palette=["#155d59","#37459c","#9c2b5b","#78501e","#29547f","#5b398d",
    "#426329","#983b37","#225e78","#6a2e74","#63531a","#425480"];
  let options=[],degrees=0,busy=false,chosen=-1;
  const wrap=n=>((n%360)+360)%360;
  function redraw(){
    const lines=ta.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    options=[...new Set(lines)];
    degrees=0;
    chosen=-1;
    disc.style.transform="";
    disc.replaceChildren();
    spin.disabled=options.length<2||options.length>12;
    remove.disabled=true;
    el("wheel-count").textContent=options.length>12
      ? "Hjólið tekur við allt að 12 ólíkum valkostum."
      : options.length+" valkostir. Settu inn 2 til 12 ólíka valkosti.";
    const count=options.length;
    if(!count||count>12){disc.style.background="";return;}
    const step=360/count;
    disc.style.background="conic-gradient("+options.map((_,i)=>
      palette[i]+" "+(step*i)+"deg "+(step*(i+1))+"deg").join(", ")+")";
    options.forEach((name,i)=>{
      const label=node("span",name,"slemb-wheel-label");
      label.title=name;
      label.style.setProperty("--at",((i+.5)*step)+"deg");
      disc.append(label);
    });
  }
  ta.addEventListener("input",()=>{
    redraw();
    el("wheel-result").textContent="Snúðu hjólinu til að velja.";
  });
  spin.addEventListener("click",async()=>{
    if(busy||spin.disabled)return;
    busy=true;
    spin.disabled=true;
    remove.disabled=true;
    ta.readOnly=true;
    const index=int(0,options.length-1), winner=options[index];
    const target=wrap(-(index+.5)*360/options.length);
    const next=degrees+360*5+wrap(target-wrap(degrees));
    if(!reducedMotion()&&disc.animate){
      el("wheel-result").textContent="Hjólið snýst…";
      const animation=disc.animate([{transform:"rotate("+degrees+"deg)"},{transform:"rotate("+next+"deg)"}],
        {duration:1900,easing:"cubic-bezier(.14,.66,.15,1)"});
      try {await animation.finished;} catch {}
    }
    degrees=target;
    disc.style.transform="rotate("+target+"deg)";
    chosen=index;
    busy=false;
    spin.disabled=false;
    remove.disabled=false;
    ta.readOnly=false;
    report("wheel-result","Hjólið valdi: "+winner);
  });
  remove.addEventListener("click",()=>{
    if(chosen<0)return;
    const winner=options[chosen];
    options.splice(chosen,1);
    ta.value=options.join("\n");
    redraw();
    report("wheel-result",winner+" er nú tekið úr hjólinu.");
    ta.focus();
  });
  redraw();

  const size=el("bingo-size"), draw=el("bingo-draw"), reset=el("bingo-reset"), board=el("bingo-board");
  const undo=el("bingo-undo"), clone=el("bingo-copy"), copyStatus=el("bingo-copy-status");
  let total=75, numbers=[], called=[], squares=[];
  const call=n=>total===75?"BINGO"[Math.floor((n-1)/15)]+"-"+n:String(n);
  function newBingo(){
    total=Number(size.value)===90?90:75;
    numbers=shuffle(Array.from({length:total},(_,i)=>i+1));
    called=[];
    squares=Array.from({length:total},(_,i)=>node("li",call(i+1)));
    board.replaceChildren(...squares);
    size.disabled=false;
    draw.disabled=false;
    reset.disabled=true;
    undo.disabled=clone.disabled=true;
    copyStatus.textContent="";
    el("bingo-recent").textContent="";
    el("bingo-result").textContent="Tilbúið. "+total+" tölur eftir.";
  }
  size.addEventListener("change",newBingo);
  reset.addEventListener("click",()=>{
    newBingo();
    size.focus();
  });
  function recentBingo(){
    el("bingo-recent").textContent=called.length?"Síðustu tölur: "+called.slice(-5).reverse().map(call).join(" · "):"";
    undo.disabled=clone.disabled=!called.length;
    copyStatus.textContent="";
  }
  clone.addEventListener("click",()=>{
    if(called.length) copy(call(called[called.length-1]),copyStatus);
  });
  undo.addEventListener("click",()=>{
    if(!called.length)return;
    const n=called.pop();
    squares[n-1].classList.remove("called","latest");
    squares[n-1].removeAttribute("aria-label");
    numbers.splice(int(0,numbers.length),0,n);
    if(called.length)squares[called[called.length-1]-1].classList.add("latest");
    size.disabled=!!called.length;
    reset.disabled=!called.length;
    draw.disabled=false;
    recentBingo();
    report("bingo-result",call(n)+" var afturkölluð. "+numbers.length+" tölur eftir.");
    if(!called.length)draw.focus();
  });
  draw.addEventListener("click",()=>{
    if(!numbers.length)return;
    const n=numbers.pop();
    if(called.length)squares[called[called.length-1]-1].classList.remove("latest");
    called.push(n);
    squares[n-1].classList.add("called","latest");
    squares[n-1].setAttribute("aria-label",call(n)+", dregið");
    size.disabled=true;
    draw.disabled=!numbers.length;
    reset.disabled=false;
    recentBingo();
    const left=numbers.length;
    report("bingo-result",call(n)+(left===1?" · 1 tala eftir":left?" · "+left+" tölur eftir":" · Allar tölur dregnar!"));
    if(!left)reset.focus();
  });
  newBingo();

  const suits=[["♠","spaði",false],["♥","hjarta",true],["♦","tígull",true],["♣","lauf",false]];
  const ranks=["Ás","2","3","4","5","6","7","8","9","10","Gosi","Drottning","Kóngur"];
  const short=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const deck=()=>suits.flatMap(([suit,name,red])=>ranks.map((rank,i)=>({rank,short:short[i],suit,name,red})));
  const drawCard=el("deck-draw"), resetDeck=el("deck-reset"), qty=el("deck-count");
  let cards=[],history=[];
  const description=c=>c.rank+" í "+({"spaði":"spaða","hjarta":"hjarta","tígull":"tígli","lauf":"laufi"}[c.name]);
  function newDeck(message){
    cards=shuffle(deck());
    history=[];
    drawCard.disabled=false;
    el("deck-cards").replaceChildren();
    el("deck-history").replaceChildren();
    el("deck-history-count").textContent="(0)";
    el("deck-result").textContent=message;
  }
  resetDeck.addEventListener("click",()=>newDeck("Stokkurinn var stokkaður. 52 spil eftir."));
  drawCard.addEventListener("click",()=>{
    const count=Math.min(Number(qty.value),cards.length);
    if(!count)return;
    const drawn=cards.splice(-count).reverse();
    history.push(...drawn);
    el("deck-history-count").textContent="("+history.length+")";
    el("deck-cards").replaceChildren(...drawn.map(c=>{
      const card=node("li",c.short+c.suit,"slemb-playing-card"+(c.red?" red":""));
      card.setAttribute("aria-label",description(c));
      return card;
    }));
    el("deck-history").prepend(...drawn.slice().reverse().map(c=>{
      const chip=node("li",c.short+c.suit,"chip");
      chip.setAttribute("aria-label",description(c));
      return chip;
    }));
    const left=cards.length;
    drawCard.disabled=!left;
    report("deck-result",drawn.map(description).join(", ")+". "+(left?left+" spil eftir.":"Stokkurinn er tómur."));
    if(!left)resetDeck.focus();
  });
  newDeck("Tilbúið. 52 spil eftir.");
})();
