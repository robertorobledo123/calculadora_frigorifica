const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const engine = require('../calc-engine');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const script = html.match(/<script>\s*('use strict';[\s\S]*?)<\/script>/)[1].replace(/\ninit\(\);\s*$/, '\n');
const elements = new Map();
function element(selector) {
  if (!elements.has(selector)) {
    const classes = new Set();
    elements.set(selector, {value:'',textContent:'',innerHTML:'',dataset:{},validity:{badInput:false},style:{},
      nextElementSibling:{textContent:''},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)},
      addEventListener(){},setAttribute(){},scrollIntoView(){} });
  }
  return elements.get(selector);
}
const storage = new Map();
const context = vm.createContext({FrigoCalcEngine:engine,console,Intl,Date,crypto:require('node:crypto').webcrypto,
 document:{querySelector:element,querySelectorAll:()=>[]},window:{scrollTo(){}},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
 setTimeout:()=>1,clearTimeout(){} });
vm.runInContext(script,context);
const data={length:3,width:3,height:2.44,insideTemp:0,outsideTemp:40,soilTemp:25,insideRH:85,outsideRH:70,
 solarCorrection:3,wallU:.29,roofU:.29,floorU:.3,doorU:1.8,doorWidth:1.2,doorHeight:2.2,doorOpenings:30,doorMinutes:1,doorProtection:.72,
 altitudeM:1650,atmosphericPressureKPa:0,dailyProductMass:100,inventoryMass:1000,productInTemp:5,productOutTemp:0,productHours:20,
 packagingPct:8,packagingCp:1.8,cpAbove:3.31,cpBelow:1.67,latentHeat:247,freezingPoint:-2.2,respiration:0,
 peopleCount:1,peopleHours:2,peopleWatts:270,lightingDensity:8,lightingHours:2,fanWatts:250,fanHours:20,
 pumpWatts:0,pumpHours:0,otherWatts:0,otherHours:0,defrostKw:2,defrostCount:3,defrostMinutes:20,defrostFraction:60,
 runtimeHours:18,safetyMargin:10,evapTemp:-7,condTemp:50,carnotEfficiency:38,electricRate:2.65,projectName:'Escenario de conservación',applicationType:'Proceso alimentario'};
context.fixture=data;
const evaluate=s=>vm.runInContext(s,context);
evaluate('applyData(fixture); runCalculation({revealResults:false});');
assert.match(element('#liveCapacity').textContent,/4.498/);
assert.ok(Math.abs(evaluate('lastResult.requiredCapacity')-4.498292)<.00001);
console.log('ok - captura y seleccion del escenario revisado');
evaluate('addScenario("Base guardada");');
const base=storage.get('frigocalc_scenario_base');
element('#safetyMargin').value='20';
evaluate('invalidateCalculation();');
assert.equal(element('#liveCapacity').textContent,'Pendiente');
assert.equal(evaluate('lastResult'),null);
assert.equal(element('#resultsSection').classList.contains('hidden'),true);
evaluate('runCalculation({revealResults:false}); addScenario("Alternativa"); renderScenarios();');
assert.equal(storage.get('frigocalc_scenario_base'),base);
assert.match(element('#scenarioTableBody').innerHTML,/9.09%/);
evaluate('scenarioBaseId=scenarios[1].id; renderScenarios();');
const selected=storage.get('frigocalc_scenario_base');
evaluate('lastResult = {requiredCapacity:999}; renderScenarios();');
assert.equal(storage.get('frigocalc_scenario_base'),selected);
console.log('ok - datos pendientes y referencia fija seleccionable');
element('#productOutTemp').value='-18';
evaluate('runCalculation({revealResults:false});');
assert.match(element('#calculationErrors').textContent,/no puede ser menor/);
assert.equal(evaluate('lastResult'),null);
console.log('ok - error persistente bloquea resultado incompatible');
context.old={id:'legacy',savedAt:new Date().toISOString(),data,result:{data,engineVersion:'anterior',requiredCapacity:10.75}};
evaluate('scenarios=[{id:"legacy",name:"Anterior",result:old.result}]; renderScenarios();');
assert.match(element('#scenarioTableBody').innerHTML,/4.498 kW/);
assert.doesNotMatch(element('#scenarioTableBody').innerHTML,/10.75/);
const refreshed=evaluate('migrateProject(old)');
assert.equal(refreshed.result.engineVersion,engine.ENGINE_VERSION);
assert.equal(refreshed.data.productOutTemp,0);
assert.equal(context.old.result.requiredCapacity,10.75);
evaluate('scenarios=[{id:"invalid",name:"Antiguo incompatible",data:{...fixture,productOutTemp:-18}}];renderScenarios();');
assert.match(element('#scenarioTableBody').innerHTML,/Requiere revisión/);
console.log('ok - proyectos anteriores recalculados, entradas originales preservadas e invalidos identificados');
// Compile both inline entry points to catch syntax regressions without a browser dependency.
const industrial=fs.readFileSync(require.resolve('../industrial.html'),'utf8');
for(const match of industrial.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
console.log('ok - sintaxis de interfaces convencional e industrial');
context.storedRoom={...data,applicationType:'Conservación media temperatura',schemaVersion:2};
evaluate('applyData(FrigoCalcEngine.migrateData(storedRoom)); runCalculation({revealResults:false});');
const daily=evaluate('lastResult');
assert.equal(daily.capacityBasis,'daily');
assert.equal(daily.requiredCapacity,daily.totalEnergy/18);
for(const selector of ['#targetHoursField','#marginField','#protectionField']){
  assert.equal(element(selector).classList.contains('hidden'),true);
}
assert.match(element('#reportBody').innerHTML,/Balance diario sin margen/);
assert.doesNotMatch(element('#reportBody').innerHTML,/Tiempo objetivo|margen explícito/);
assert.equal(element('#overviewCapacity').textContent,element('#liveCapacity').textContent);
assert.equal(element('#reportCapacity').textContent,element('#liveCapacity').textContent);
evaluate('addDoorScenario()');
assert.ok(evaluate('scenarios.at(-1).result.air.energy')<daily.air.energy);
evaluate('applyData(fixture);runCalculation({revealResults:false})');
assert.equal(element('#marginField').classList.contains('hidden'),false);
assert.match(element('#reportBody').innerHTML,/Tiempo objetivo/);
console.log('ok - balance diario al reabrir conservación, reporte y cambio de aplicación');

evaluate("applyData({...fixture,applicationType:'Blast freezer',systemType:'Dos etapas',defrostMode:'estimated'});runCalculation({revealResults:false});");
assert.equal(evaluate('lastResult.capacityBasis'),'batch');
assert.equal(element('#resultMonthlyCost').textContent,'—');
assert.equal(element('#runtimeField').classList.contains('hidden'),true);
assert.equal(element('#copField').classList.contains('hidden'),false);
assert.match(element('#reportBody').innerHTML,/Un ciclo diario/);
assert.doesNotMatch(element('#reportBody').innerHTML,/margen de 10%|NaN/);
console.log('ok - lote con deshielo estimado, sin costo ficticio para dos etapas');
