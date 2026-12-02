import {database} from './data.js';
import {cost,might,validate} from './engine.js';

export const GRADE_UP=Object.freeze({
 id:'grade-up-2026-12',target:350,names:Object.freeze(['Thornhide Warden','Hexfire Warlock']),
 milestones:Object.freeze([{level:150,reward:500},{level:250,reward:750},{level:350,reward:1250}].map(Object.freeze)),
 start:Date.parse('2026-12-01T00:00:00Z'),end:Date.parse('2026-12-12T00:00:00Z')
});
const currencies=['pe','Order','Nature','Chaos'];
const labels={pe:'Purple Essence',Order:'Order Jewels',Nature:'Nature Jewels',Chaos:'Chaos Jewels'};
let selectedTarget=350;
const phaseAt=now=>now<GRADE_UP.start?'upcoming':now>=GRADE_UP.end?'ended':'active';
const fmt=n=>n.toLocaleString();
export const milestoneReward=level=>GRADE_UP.milestones.reduce((sum,m)=>sum+(level>=m.level?m.reward:0),0);
export function gradeUpCountdown(now=Date.now()){
 const phase=phaseAt(now);if(phase==='ended')return {phase,label:'Campaign ended',text:''};
 const seconds=Math.ceil(((phase==='upcoming'?GRADE_UP.start:GRADE_UP.end)-now)/1000),pad=n=>String(n).padStart(2,'0');
 return {phase,label:phase==='upcoming'?'Starts in':'Time left to complete',text:`${Math.floor(seconds/86400)}d ${pad(Math.floor(seconds/3600)%24)}h ${pad(Math.floor(seconds/60)%60)}m ${pad(seconds%60)}s`};
}
export function mountGradeUpCountdown(container,onPhaseChange){
 const select=container.querySelector('[data-grade-target]');
 const change=()=>{selectedTarget=Number(select.value);onPhaseChange();};
 select?.addEventListener('change',change);
 const timer=container.querySelector('[data-grade-countdown]');
 const update=()=>{if(!timer)return;const current=gradeUpCountdown();if(current.phase!==timer.dataset.gradeCountdown){onPhaseChange();return;}timer.textContent=current.text;};
 const interval=timer?setInterval(update,1000):null;
 document.addEventListener('visibilitychange',update);
 return ()=>{if(interval!==null)clearInterval(interval);document.removeEventListener('visibilitychange',update);select?.removeEventListener('change',change);};
}
const rosterMight=levels=>database.reduce((sum,v)=>sum+might(v.rarity,levels[v.name]||0),0);
export function gradeUpPlan(account,now=Date.now(),target=350){
 validate(account);
 if(!GRADE_UP.milestones.some(m=>m.level===target))throw Error('Choose a campaign milestone.');
 const multiplier=account.settings.guildBoost?.95:1;
 const cards=GRADE_UP.names.map(name=>{
  const v=database.find(v=>v.name===name),level=account.levels[name]||0;
  let essence=0,jewels=0;
  for(let l=Math.max(1,level);l<target;l++){const {p,j}=cost(l,multiplier);essence+=p;jewels+=j;}
  return {...v,level,essence,jewels,owned:level>0,ready:level>=target,reward:milestoneReward(level),projectedReward:milestoneReward(Math.max(level,target))};
 });
 const required=Object.fromEntries(currencies.map(k=>[k,0]));
 for(const v of cards){required.pe+=v.essence;required[v.faction]+=v.jewels;}
 const ticketEssence=14000*(Math.floor(account.resources.regatta/2500)+Math.floor(account.resources.chariot/2500));
 const available=Object.fromEntries(currencies.map(k=>[k,account.resources[k]+(k==='pe'?ticketEssence:0)]));
 const shortfall=Object.fromEntries(currencies.map(k=>[k,Math.max(0,required[k]-available[k])]));
 const projectedLevels={...account.levels};
 for(const v of cards)projectedLevels[v.name]=Math.max(v.level,target);
 const startingMight=rosterMight(account.levels),projectedMight=rosterMight(projectedLevels);
 const reward=cards.reduce((s,v)=>s+v.reward,0),projectedReward=cards.reduce((s,v)=>s+v.projectedReward,0);
 return {target,cards,required,available,shortfall,ticketEssence,startingMight,projectedMight,mightGained:projectedMight-startingMight,reward,projectedReward,additionalReward:projectedReward-reward,completed:cards.filter(v=>v.ready).length,unowned:cards.filter(v=>!v.owned).length,affordable:Object.values(shortfall).every(n=>!n),phase:phaseAt(now)};
}
function portraitHTML(v){
 const r=v.portraitRegion;
 return r?`<span class="grade-portrait" aria-hidden="true" style="background-image:url('${v.portrait}');background-size:${100/r.width}% ${100/r.height}%;background-position:${100*r.x/(1-r.width)}% ${100*r.y/(1-r.height)}%"></span>`:`<img class="grade-portrait" src="${v.portrait}" alt="" width="46" height="46">`;
}
export function gradeUpHTML(account,now=Date.now()){
 const p=gradeUpPlan(account,now,selectedTarget),countdown=gradeUpCountdown(now),ended=p.phase==='ended';
 const state=ended?'Campaign ended · saved levels shown':p.completed===2?'Both troops meet your selected milestone':p.unowned?'Unlock missing troops before upgrading':p.affordable?'Your budget covers the selected upgrades':'More resources needed for the selected upgrades';
 return `<section class="grade-up" aria-labelledby="grade-title">
 <div class="grade-hero"><div><span class="eyebrow">VANGUARD CAMPAIGN · DECEMBER 2026</span><h2 id="grade-title">Grade Up Campaign</h2><p>Level Thornhide Warden and Hexfire Warlock to earn <strong>Seals of Valor</strong>. Each troop earns rewards independently.</p></div><div class="grade-reward"><span aria-hidden="true">🏆</span><small>MAXIMUM REWARD</small><strong>5,000 SOVs</strong></div></div>
 <div class="grade-status"><div><span class="grade-phase ${p.phase}">${{upcoming:'Upcoming',active:'Campaign live',ended:'Campaign ended'}[p.phase]}</span><p>Dec 1, 00:00 UTC through Dec 11, 23:59 UTC</p></div><div class="grade-count"><strong>${fmt(p.reward)} / 5,000</strong><span>SOVs indicated by saved levels</span></div></div>
 ${countdown.text?`<div class="grade-countdown"><span id="grade-countdown-label">${countdown.label}</span><strong role="timer" aria-live="off" aria-labelledby="grade-countdown-label" data-grade-countdown="${countdown.phase}">${countdown.text}</strong></div>`:''}
 <progress class="grade-progress" aria-label="Reward indicated by saved levels" value="${p.reward}" max="5000"></progress>
 <section class="card"><label for="grade-target"><strong>Plan both troops to milestone</strong></label><select id="grade-target" data-grade-target>${GRADE_UP.milestones.map(m=>`<option value="${m.level}" ${m.level===p.target?'selected':''}>Level ${m.level} · ${fmt(milestoneReward(m.level))} SOVs per troop total</option>`).join('')}</select><p class="help">Troops already above this milestone stay at their current level. You can earn rewards with either troop alone.</p></section>
 <p class="grade-result" role="status"><strong>${state}</strong></p>
 <div class="grade-troops grade-december-troops">${p.cards.map(v=>`<article class="card grade-troop"><span class="grade-troop-state ${v.ready?'ready':''}">${v.ready?'✓ Milestone reached':v.owned?'Below selected milestone':'Unlock first'}</span><div class="grade-troop-identity">${portraitHTML(v)}<div><h3>${v.name}</h3><span class="${v.faction.toLowerCase()}">${v.faction} · Legendary</span></div></div><strong class="grade-level">${v.owned?`Level ${fmt(v.level)}`:'Unowned'}</strong><p>${fmt(v.reward)} SOVs at saved level</p><ul>${GRADE_UP.milestones.map(m=>`<li>${v.level>=m.level?'✓ ':''}Level ${m.level} · +${fmt(m.reward)} SOVs</li>`).join('')}</ul>${!v.ready&&!ended?`<p>${v.owned?`${p.target-v.level} levels to selected milestone`:'Costs assume unlocking at level 1'}<br>${fmt(v.essence)} essence · ${fmt(v.jewels)} ${v.faction} Jewels</p>`:''}</article>`).join('')}</div>
 <section class="card grade-might"><h3>Projected rewards and Vanguard Might</h3><dl><div><dt>SOVs after selected upgrades</dt><dd>${fmt(p.projectedReward)}</dd></div><div><dt>Additional SOVs</dt><dd>+${fmt(p.additionalReward)}</dd></div><div><dt>Might gained</dt><dd>+${fmt(p.mightGained)}</dd></div></dl><dl><div><dt>Current total Might</dt><dd>${fmt(p.startingMight)}</dd></div><div><dt>After selected upgrades</dt><dd>${fmt(p.projectedMight)}</dd></div></dl><p class="help">Totals add the Might shown on each card. ${p.unowned?'Assumes missing troops are unlocked first. ':''}Rewards are estimates from saved levels; the game tracks each troop’s highest level during the campaign. Pending rewards are not added to your saved SOV balance.</p></section>
 ${!ended&&p.completed<2?`<section class="card grade-budget"><div class="heading"><div><span class="eyebrow">UPGRADE BUDGET</span><h3>Cost to reach level ${p.target}</h3></div><span class="context-chip">Guild Boost ${account.settings.guildBoost?'ON':'OFF'}</span></div><div class="tablewrap"><table><thead><tr><th scope="col">Resource</th><th scope="col">Required</th><th scope="col">Available</th><th scope="col">Still needed</th></tr></thead><tbody>${currencies.map(k=>`<tr><th scope="row">${labels[k]}</th><td>${fmt(p.required[k])}</td><td>${fmt(p.available[k])}</td><td class="${p.shortfall[k]?'grade-shortfall':''}">${fmt(p.shortfall[k])}</td></tr>`).join('')}</tbody></table></div><p class="help">Available essence includes ${fmt(p.ticketEssence)} from full ticket bundles. Unlock costs are excluded.</p></section>`:''}
 <details class="card grade-rules"><summary>Campaign rules and reward delivery</summary><ul><li>Each troop counts separately, using its highest level reached during the campaign. Both troops are not required.</li><li>Rewards stack: level 150 earns 500, level 250 adds 750, and level 350 adds 1,250 Seals of Valor. That is 2,500 per troop, or 5,000 for both.</li><li>All progress on these two troops during the campaign counts.</li><li>Rewards arrive automatically after the campaign ends. No screenshots or support tickets are needed.</li></ul></details></section>`;
}
