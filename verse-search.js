// Search a separate index. Always display the original verse.
(() => {
  function words(text) {
    return text.normalize('NFKC').replace(/[\u200c\u200d\u0640]/gu,'')
      .replace(/[\u06d6-\u06ed]/gu,'').replace(/[\u0649\u064a]\u0670/g,'ى')
      .replace(/\u0670/g,'ا').replace(/\p{M}/gu,'')
      .replace(/[أإآٱ]/g,'ا').replace(/[یىئ]/g,'ي').replace(/ک/g,'ك')
      .replace(/ؤ/g,'و').replace(/[ةۀ]/g,'ه')
      .replace(/اللاه/g,'الله').replace(/الرحمان/g,'الرحمن')
      .replace(/(^|[^\p{L}])(?:ال)?سما?وا?ت(?=$|[^\p{L}])/gu,'$1سماوات').match(/\p{L}+/gu) || [];
  }

  function variants(w) {
    const forms = [w];
    if (/^[وف].{3,}/.test(w)) forms.push(w.slice(1));
    for (const x of forms.slice()) {
      if (/^ال.{3,}/.test(x)) forms.push(x.slice(2));
    }
    return forms;
  }

  function near(a,b) {
    if (Math.min(a.length,b.length)<3 || Math.abs(a.length-b.length)>1) return false;
    if (a.length>b.length) return near(b,a);
    let i=0;
    while (i<a.length && a[i]===b[i]) i++;
    if (a.length<b.length) return a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }

  const rows=[], vocab=new Map();
  function buildIndex() {
    for (const [name,s] of suras) s.verses.forEach((text,i)=>{
      const tokens=words(text);
      for(const token of tokens) if(!vocab.has(token)) vocab.set(token,variants(token));
      rows.push({name,n:i+1,text,tokens});
    });
  }

  function search(query) {
    if(!rows.length) buildIndex();
    const hits=[];
    if(query.length>Math.max(...rows.map(r=>r.tokens.length))) return hits;
    const scores=query.map(w=>{
      const forms=variants(w), scores=new Map();
      for(const [token,alts] of vocab) {
        if(w===token) scores.set(token,0);
        else if(forms.some(x=>alts.includes(x))) scores.set(token,1);
        else if(forms.some(x=>alts.some(y=>near(x,y)))) scores.set(token,100);
      }
      return scores;
    });
    // Match distinct words in order, allowing one typo across the phrase.
    for(const row of rows) {
      let best=Infinity;
      const t=row.tokens;
      for(let i=0;i<=t.length-query.length;i++) {
        const first=scores[0].get(t[i]);
        if(first===undefined) continue;
        let costs=[first];
        for(let k=1;k<query.length;k++){
          let min=Infinity, next=[];
          for(let gap=0;gap<=t.length-i-query.length;gap++){
            min=Math.min(min,costs[gap]??Infinity);
            const c=min+(scores[k].get(t[i+k+gap])??Infinity);
            if(c<200) next[gap]=c;
          }
          costs=next;
          if(!costs.length) break;
        }
        costs.forEach((c,gap)=>{best=Math.min(best,(c>=100?100:0)+Math.min(99,(c%100)+gap*6))});
      }
      if(best<Infinity) hits.push({row,best});
    }
    return hits.sort((a,b)=>a.best-b.best);
  }

  const query=$('query'), box=$('results'), original=query.oninput;
  const css=document.createElement('style');
  css.textContent='.results button.verseHit{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px;color:#143e32;background:#fffdf6;border:1px solid #daccaa;border-radius:10px;margin:5px auto}.verseHit span{font:19px/1.85 Quran,serif;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.verseHit small{font-size:13px;line-height:1.8;color:#145344;text-align:center}.verse.found{background:#ffdf83a6;border-radius:4px}#query::placeholder{font-size:13px}';
  document.head.append(css);
  let timer;
  function reset(){
    clearTimeout(timer);
    $('chosen').hidden=$('ayah').closest('label').hidden=false;
    $('go').hidden=mode==='gift';
  }
  for(const id of ['searchOpen','giftOpen','closeModal']) $(id).addEventListener('click',reset);
  $('searchOpen').addEventListener('click',()=>{$('modalTitle').textContent='جست‌وجوی سوره و متن آیات';query.value='';query.focus()});
  query.oninput=()=>{
    reset();
    const terms=words(query.value);
    box.scrollTop=0;
    original.call(query);
    if(terms.length<2) {
      if(terms.length && !box.childElementCount) box.textContent='برای یافتن آیه، یک کلمهٔ دیگر هم بنویسید.';
      return;
    }
    if(!box.childElementCount) box.replaceChildren();
    $('chosen').hidden=$('ayah').closest('label').hidden=$('go').hidden=true;
    for(const btn of box.children) btn.addEventListener('click',reset);
    const busy=document.createElement('div');
    busy.textContent='در حال جست‌وجوی آیات…';
    box.append(busy);
    timer=setTimeout(()=>{
      busy.remove();
      if(mode!=='search'||$('veil').hidden) return;
      const hits=search(terms), status=document.createElement('div');
      status.setAttribute('role','status');
      status.textContent=hits.length?f(hits.length)+' آیه':'آیه‌ای پیدا نشد. دو واژهٔ دیگر را امتحان کنید.';
      box.append(status);
      let offset=0;
      function more(){
        for(const {row,best} of hits.slice(offset,offset+30)){
          const b=document.createElement('button'), start=document.createElement('span'), ref=document.createElement('small');
          b.className='verseHit';
          start.lang='ar';
          start.textContent=row.text;
          ref.append(row.name,document.createElement('br'),'آیه '+f(row.n));
          if(best>=100) ref.append(document.createElement('br'),'تقریبی');
          b.append(start,ref);
          b.onclick=()=>{
            reset();
            choose(row.name,row.n);
            $('go').click();
            requestAnimationFrame(()=>{
              const nodes=[...$('sheet').querySelectorAll('.verse')].filter(v=>v.dataset.sura===row.name && +v.dataset.ayah===row.n);
              nodes.forEach(v=>v.classList.add('found'));
              nodes[0]?.scrollIntoView({block:'center'});
              setTimeout(()=>nodes.forEach(v=>v.classList.remove('found')),4000);
            });
          };
          box.append(b);
        }
        offset+=30;
        if(offset<hits.length){
          const b=document.createElement('button');
          b.textContent='نمایش نتایج بیشتر';
          b.onclick=()=>{b.remove();more()};
          box.append(b);
        }
      }
      more();
    },140);
  };

  const phrase=new URLSearchParams(location.search).get('search');
  if(phrase) {
    show('reader');
    document.fonts.ready.then(()=>{
      openModal('search');
      $('modalTitle').textContent='جست‌وجوی سوره و متن آیات';
      query.value=phrase;
      query.oninput();
      history.replaceState(null,'',location.pathname);
    });
  }
})();
