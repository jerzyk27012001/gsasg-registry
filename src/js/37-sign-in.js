/* ============================ sign in ============================ */
function renderLogin(){
  const card_ = a => el('button',{class:'acct',type:'button','aria-current':String(currentUser.id===a.id),
      onclick:()=>signIn(a)},
    el('div',{class:'nm'},a.name), el('div',{class:'rl'},a.role),
    el('span',{class:'sc'+(a.scope==='all'?'':' site')}, a.scope==='all'? 'Sees all sites' : 'Sees only '+siteShort(a.scope)));
  return el('div',{},
    el('div',{class:'banner'},
      el('span',{html:ICON.info}),
      el('div',{},el('b',{},'Demo sign-in. '),
        'Pick an account to see the registry the way that person would. In the production registry every user has their own password and two-factor login, and the server sends each site only its own patients.')),
    el('div',{class:'sect mt'}, el('h2',{},'INI — all sites')),
    el('div',{class:'acctgrid'}, ACCOUNTS.filter(a=>a.scope==='all').map(card_)),
    el('div',{class:'sect mt'}, el('h2',{},'Participating sites — own site only')),
    el('div',{class:'acctgrid'}, ACCOUNTS.filter(a=>a.scope!=='all').map(card_)));
}

