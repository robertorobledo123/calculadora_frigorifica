const assert = require('node:assert/strict');
const engine = require('../calc-engine');

function approx(actual, expected, tolerance = 1e-6, message = '') {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected}, got ${actual}`);
}

function run(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

function satBuckKPa(tempC) {
  if (tempC >= 0) return 0.61121 * Math.exp((18.678 - tempC / 234.5) * (tempC / (257.14 + tempC)));
  return 0.61115 * Math.exp((23.036 - tempC / 333.7) * (tempC / (279.82 + tempC)));
}

function humidityRatio(tempC, rhPct, pressureKPa) {
  const pv = Math.max(0, Math.min(100, rhPct)) / 100 * satBuckKPa(tempC);
  return 0.62198 * pv / Math.max(0.1, pressureKPa - pv);
}

function enthalpy(tempC, rhPct, pressureKPa) {
  const w = humidityRatio(tempC, rhPct, pressureKPa);
  return 1.006 * tempC + w * (2501 + 1.86 * tempC);
}

function dryDensity(tempC, rhPct, pressureKPa) {
  const w = humidityRatio(tempC, rhPct, pressureKPa);
  return pressureKPa * 1000 / (287.055 * (tempC + 273.15) * (1 + 1.6078 * w));
}

function baseData() {
  return {
    length: 10, width: 6, height: 4,
    insideTemp: -18, outsideTemp: 35, soilTemp: 18, insideRH: 85, outsideRH: 55,
    solarCorrection: 3, wallU: 0.24, roofU: 0.24, floorU: 0.30, doorU: 1.8,
    doorWidth: 1.2, doorHeight: 2.2, doorOpenings: 30, doorMinutes: 1, doorProtection: 1,
    altitudeM: 0, atmosphericPressureKPa: 0, infiltrationMethod: 'door', maxSimultaneousDoors: 1, trafficMultiplier: 1,
    dailyProductMass: 1000, inventoryMass: 5000, productInTemp: 5, productOutTemp: -18, productHours: 18,
    packagingPct: 8, packagingCp: 1.8, cpAbove: 3.31, cpBelow: 1.67, latentHeat: 247, freezingPoint: -2.2, respiration: 0,
    peopleCount: 2, peopleHours: 4, peopleWatts: 350, lightingDensity: 8, lightingHours: 6,
    fanWatts: 900, fanHours: 20, fanHeatFraction: 100, pumpWatts: 300, pumpHours: 12, pumpHeatFraction: 0,
    auxiliaryWatts: 500, auxiliaryHours: 4, auxiliaryHeatFraction: 100,
    defrostKw: 6, defrostCount: 3, defrostMinutes: 25, dripMinutes: 0, fanDelayMinutes: 0, defrostFraction: 60,
    runtimeHours: 18, safetyMargin: 10, evapTemp: -25, condTemp: 45, carnotEfficiency: 38, electricRate: 2.65,
    refrigerant: 'R404A', systemType: 'Expansion directa'
  };
}

run('psicrometria usa Buck sobre agua y sobre hielo', () => {
  approx(engine.saturationPressureKPa(20), satBuckKPa(20), 1e-12, 'presion saturacion agua kPa');
  approx(engine.saturationPressureKPa(-10), satBuckKPa(-10), 1e-12, 'presion saturacion hielo kPa');
});

run('transmision resta puertas, usa U por puerta y temperatura de suelo', () => {
  const data = {
    length: 10, width: 5, height: 4,
    insideTemp: -5, outsideTemp: 35, solarCorrection: 2, soilTemp: 15,
    wallU: 0.25, roofU: 0.20, floorU: 0.30,
    doors: [
      { width: 2, height: 2, uValue: 1.6 },
      { width: 1, height: 2, uValue: 2.0 }
    ]
  };
  const result = engine.transmissionLoad(data);
  const floorAreaM2 = 10 * 5;
  const grossWallAreaM2 = 2 * (10 * 4 + 5 * 4);
  const doorAreaM2 = 2 * 2 + 1 * 2;
  const netWallAreaM2 = grossWallAreaM2 - doorAreaM2;
  const deltaWallK = 35 + 2 - (-5);
  const deltaFloorK = 15 - (-5);
  const wallsKwhDay = 0.25 * netWallAreaM2 * deltaWallK * 24 / 1000;
  const roofKwhDay = 0.20 * floorAreaM2 * deltaWallK * 24 / 1000;
  const floorKwhDay = 0.30 * floorAreaM2 * deltaFloorK * 24 / 1000;
  const doorKwhDay = (1.6 * 4 + 2.0 * 2) * deltaWallK * 24 / 1000;
  approx(result.walls, wallsKwhDay, 1e-9, 'muros kWh/dia');
  approx(result.door, doorKwhDay, 1e-9, 'puertas kWh/dia');
  approx(result.energy, wallsKwhDay + roofKwhDay + floorKwhDay + doorKwhDay, 1e-9, 'transmision total kWh/dia');
});

run('duplicar area duplica transmision de muros si todo lo demas es igual', () => {
  const a = engine.transmissionLoad({ length: 10, width: 5, height: 4, insideTemp: 0, outsideTemp: 30, solarCorrection: 0, soilTemp: 0, wallU: 0.2, roofU: 0, floorU: 0, doorWidth: 0, doorHeight: 0, doorU: 0 });
  const b = engine.transmissionLoad({ length: 20, width: 10, height: 4, insideTemp: 0, outsideTemp: 30, solarCorrection: 0, soilTemp: 0, wallU: 0.2, roofU: 0, floorU: 0, doorWidth: 0, doorHeight: 0, doorU: 0 });
  approx(b.walls / a.walls, 2, 1e-12, 'relacion area muros');
});

run('producto sensible sobre congelacion usa kg kJ/kgK K dividido entre 3600', () => {
  const result = engine.productThermalEnergy({ dailyProductMass: 100, productInTemp: 10, productOutTemp: 2, freezingPoint: -1, cpAbove: 3.8, cpBelow: 1.8, latentHeat: 250 });
  approx(result.totalKwh, 100 * 3.8 * 8 / 3600, 1e-12, 'producto sensible kWh/dia');
  approx(result.latent, 0, 1e-12, 'latente kJ');
});

run('congelacion completa suma sensible superior, latente completo y sensible inferior', () => {
  const result = engine.productThermalEnergy({ dailyProductMass: 100, productInTemp: 5, productOutTemp: -10, freezingPoint: -2, cpAbove: 3.6, cpBelow: 1.8, latentHeat: 250 });
  const expectedKwh = (100 * 3.6 * 7 + 100 * 250 + 100 * 1.8 * 8) / 3600;
  approx(result.totalKwh, expectedKwh, 1e-12, 'congelacion completa kWh/dia');
});

run('duplicar masa duplica carga de producto y masa cero produce cero', () => {
  const data = { dailyProductMass: 100, productInTemp: 5, productOutTemp: -10, freezingPoint: -2, cpAbove: 3.6, cpBelow: 1.8, latentHeat: 250 };
  const a = engine.productThermalEnergy(data).totalKwh;
  const b = engine.productThermalEnergy({ ...data, dailyProductMass: 200 }).totalKwh;
  approx(b / a, 2, 1e-12, 'doble masa');
  approx(engine.productThermalEnergy({ ...data, dailyProductMass: 0 }).totalKwh, 0, 1e-12, 'cero masa');
});

run('empaque usa masa diaria entrante y Cp del empaque', () => {
  const result = engine.packagingEnergy({ dailyProductMass: 1000, packagingPct: 10, packagingCp: 1.5, productInTemp: 25, productOutTemp: 0 });
  approx(result.packagingMass, 100, 1e-12, 'masa empaque kg/dia');
  approx(result.energy, 100 * 1.5 * 25 / 3600, 1e-12, 'empaque kWh/dia');
});

run('respiracion usa inventario almacenado', () => {
  const result = engine.respirationEnergy({ inventoryMass: 5000, respiration: 20 });
  approx(result.energy, 20 * 5 * 24 / 1000, 1e-12, 'respiracion kWh/dia');
});

run('caudal de puerta reproduce el ejemplo publicado de ASHRAE', () => {
  // ASHRAE Refrigeration ch. 24, example 2 (SI): A=7.431 m²,
  // H=3.048 m, rho_r=1.41, rho_i=1.25 kg/m³, dh=38.2 kJ/kg.
  const kw = engine.doorwayDryAirFlow(7.431, 3.048, 1.41, 1.25) * 38.2;
  approx(kw, 158.1, 0.1, 'carga a flujo establecido kW');
  approx(engine.doorwayDryAirFlow(2, 2, 1.2, 1.2), 0);
  approx(engine.doorwayDryAirFlow(0, 2, 1.3, 1.1), 0);
});

function reviewedRoom() {
  return { ...baseData(), length:3, width:3, height:2.44,
    insideTemp:0, outsideTemp:40, soilTemp:25, insideRH:85, outsideRH:70,
    wallU:0.29, roofU:0.29, floorU:0.3, doorProtection:0.72, altitudeM:1650,
    dailyProductMass:100, inventoryMass:1000, productOutTemp:0, productHours:20,
    peopleCount:1, peopleHours:2, peopleWatts:270, lightingHours:2,
    fanWatts:250, pumpWatts:0, auxiliaryWatts:0, defrostKw:2, defrostMinutes:20,
    evapTemp:-7, condTemp:50 };
}

run('camara revisada reproduce el calculo independiente de 4.50 kW', () => {
  const result = engine.calculate(reviewedRoom());
  approx(result.air.energy, 44.9649, 0.001, 'infiltracion kWh/dia');
  approx(result.totalEnergy, 69.5191, 0.001, 'energia diaria');
  approx(result.requiredCapacity, 4.49829, 0.0001, 'capacidad kW');
  approx(result.air.sensible + result.air.latent, result.air.energy, 1e-9);
  approx(result.air.massDryAir, result.air.infiltratedVolume * dryDensity(40,70,result.air.pressureKPa), 1e-9);
});

run('trafico global se aplica una vez y no descuenta aperturas de otras puertas', () => {
  const data = reviewedRoom();
  const base = engine.infiltrationLoad(data).energy;
  approx(engine.infiltrationLoad({...data, trafficMultiplier:2}).energy, base*2, 1e-9);
  approx(engine.infiltrationLoad({...data, doorOpenings:0}).energy, 0);
  approx(engine.infiltrationLoad({...data, doorProtection:0}).energy, 0);
  const door = {width:1.2,height:2.2,openingsPerDay:30,minutesOpen:1,protectionFactor:0.72};
  approx(engine.infiltrationLoad({...data, doors:[door,door], maxSimultaneousDoors:1}).energy,base*2,1e-9);
  approx(engine.infiltrationLoad({...data, doors:[{...door,trafficMultiplier:1.5}], trafficMultiplier:2}).energy,base*3,1e-9);
});

run('producto no puede enfriarse por debajo del aire de la camara', () => {
  assert.deepEqual(engine.validateData(reviewedRoom()), []);
  assert.ok(engine.validateData({...reviewedRoom(), productOutTemp:-18}).some(e=>e.includes('temperatura final del producto')));
  assert.ok(!engine.validateData({...reviewedRoom(), dailyProductMass:0, productOutTemp:-18}).some(e=>e.includes('temperatura final del producto')));
});

run('cero diferencia de entalpia produce cero infiltracion', () => {
  const result = engine.infiltrationLoad({ infiltrationMethod: 'measuredVolume', measuredInfiltrationM3Day: 100, insideTemp: 10, outsideTemp: 10, insideRH: 50, outsideRH: 50, atmosphericPressureKPa: 101.325 });
  approx(result.energy, 0, 1e-12, 'infiltracion cero');
});

run('personas, iluminacion, ventiladores, bombas, auxiliares y deshielo separan termico y electrico', () => {
  approx(engine.peopleLoad({ peopleCount: 3, peopleWatts: 400, peopleHours: 2 }), 3 * 400 * 2 / 1000, 1e-12, 'personas kWh/dia');
  approx(engine.lightingLoad({ length: 10, width: 5, lightingDensity: 8, lightingHours: 6 }), 10 * 5 * 8 * 6 / 1000, 1e-12, 'iluminacion kWh/dia');
  assert.deepEqual(engine.fanLoad({ fanWatts: 900, fanHours: 20, fanHeatFraction: 100 }), { thermal: 18, electric: 18 });
  assert.deepEqual(engine.pumpLoad({ pumpWatts: 1000, pumpHours: 10, pumpHeatFraction: 25 }), { thermal: 2.5, electric: 10 });
  assert.deepEqual(engine.auxiliaryLoad({ auxiliaryWatts: 500, auxiliaryHours: 4, auxiliaryHeatFraction: 50 }), { thermal: 1, electric: 2 });
  assert.deepEqual(engine.defrostLoad({ defrostKw: 6, defrostCount: 3, defrostMinutes: 20, defrostFraction: 50 }), { thermal: 3, electric: 6 });
});

run('deshielo reduce disponibilidad neta', () => {
  const result = engine.defrostAvailability({ runtimeHours: 20, defrostCount: 2, defrostMinutes: 20, dripMinutes: 10, fanDelayMinutes: 5 });
  approx(result.unavailableHours, 2 * 35 / 60, 1e-12, 'horas no disponibles');
  approx(result.availableHours, 20 - 70 / 60, 1e-12, 'horas netas');
});

run('aislamiento libre usa U de ficha o el espesor y la conductividad de la capa', () => {
  assert.equal(engine.insulationU(null, null, 0.31), 0.31);
  assert.equal(engine.insulationU(100, 0.024, 0.31), 0.24);
  assert.equal(engine.insulationU(200, 0.024, 0.31), 0.12);
  for (const args of [[null, 0.024, 0.31], [0, 0.024, null], [100, -1, null], [null, null, null]]) {
    assert.equal(engine.insulationU(...args), null);
  }
  const data = baseData();
  const walls = mm => engine.transmissionLoad({ ...data, wallU:engine.insulationU(mm, 0.024, null) }).walls;
  approx(walls(200), walls(100) / 2);
});

run('capacidad convencional usa las horas útiles y rechaza horarios agotados', () => {
  const data = { ...baseData(), runtimeHours: 20, defrostCount: 4, defrostMinutes: 30, dripMinutes: 0, fanDelayMinutes: 0 };
  const result = engine.calculate(data);
  assert.equal(result.availability.availableHours, 18);
  approx(result.energyCapacity, result.totalEnergy / 18);
  for (const runtimeHours of [2, 1.5]) {
    const invalid = { ...data, runtimeHours };
    assert.ok(engine.validateData(invalid).some(message => message.includes('No quedan horas útiles')));
    assert.throws(() => engine.calculate(invalid), /No quedan horas útiles/);
  }
});

run('margen, conversiones y consumo mensual', () => {
  approx(engine.applyDesignMargin(10, 10), 11, 1e-12, 'margen 10%');
  const conv = engine.convertCapacity(10);
  approx(conv.btu, 10 * 3412.142, 1e-9, 'BTU/h');
  approx(conv.tr, 10 / 3.5168525, 1e-9, 'TR');
  const monthly = engine.monthlyConsumption(120, 2.4, 26, 30);
  approx(monthly.monthlyKwh, (120 / 2.4 + 26) * 30, 1e-12, 'kWh/mes');
});

run('validaciones obligatorias incluyen T_evaporacion menor que T_interior', () => {
  assert.deepEqual(engine.validateData(baseData()), []);
  const errors = engine.validateData({ ...baseData(), evapTemp: -10 });
  assert.ok(errors.includes('La temperatura de evaporación debe ser menor que la temperatura interior.'));
  const doorErrors = engine.validateData({ ...baseData(), doors: [{ name: 'Puerta imposible', width: 100, height: 100, uValue: 2 }] });
  assert.ok(doorErrors.includes('El área de puertas no puede exceder el área total de muros.'));
});

run('cambiar refrigerante no modifica carga termica y cambiar COP modifica consumo', () => {
  const a = engine.calculate(baseData());
  const b = engine.calculate({ ...baseData(), refrigerant: 'R717', systemType: 'Dos etapas' });
  approx(a.totalEnergy, b.totalEnergy, 1e-9, 'carga independiente de refrigerante');
  const c = engine.calculate({ ...baseData(), explicitCop: 3 });
  approx(a.totalEnergy, c.totalEnergy, 1e-9, 'carga independiente de COP');
  assert.notEqual(a.monthlyConsumption, c.monthlyConsumption);
});

run('ningun resultado principal es NaN, infinito o negativo', () => {
  const result = engine.calculate(baseData());
  assert.deepEqual(result.validationProblems, []);
});

run('migracion conserva proyectos anteriores', () => {
  const old = { data: { productMass: 1000, outsideTemp: 30, wallU: 0.3, otherWatts: 100, otherHours: 2 }, result: { data: { productMass: 1000 } } };
  const migrated = engine.migrateProjectRecord(old);
  assert.equal(migrated.schemaVersion, engine.SCHEMA_VERSION);
  assert.equal(migrated.data.dailyProductMass, 1000);
  assert.equal(migrated.data.inventoryMass, 1000);
  assert.equal(migrated.data.auxiliaryWatts, 100);
});


// Client360, 15-12-2026. The references are displayed cooling powers in W.
// Each variant changes only the field shown compared with the base room.
function beverageRoom() {
  return { ...baseData(), applicationType:'Conservación media temperatura',
    length:8, width:5, height:3, insideTemp:3, outsideTemp:32, insideRH:80, outsideRH:50, soilTemp:22,
    solarCorrection:0, altitudeM:1550, wallU:.32, roofU:.32, floorU:.34, doorU:.5,
    insulation:{wall:{thickness:75},roof:{thickness:75},floor:{thickness:100}},
    doorMinutes:.5, doorProtection:.72, dailyProductMass:2000, inventoryMass:8000, productInTemp:25,
    productOutTemp:5, productHours:12, cpAbove:3.9, packagingPct:5, packagingCp:1.4,
    peopleCount:2, peopleHours:3, lightingHours:6, fanWatts:500, pumpWatts:0, auxiliaryWatts:0,
    defrostKw:0, defrostCount:0, defrostMinutes:0, evapTemp:-4 };
}
function checkReference(input,watts){
  assert.deepEqual(engine.validateData(input),[]);
  const result=engine.calculate(input);
  const pct=100*Math.abs(result.requiredCapacity*1000/watts-1);
  console.log('  %d W vs %d W (%s %)',Math.round(result.requiredCapacity*1000),watts,pct.toFixed(2));
  assert.ok(pct < 5, 'diferencia de ' + pct + '%');
  assert.deepEqual(result.validationProblems,[]);
  approx(result.requiredCapacity,result.totalEnergy/(result.capacityBasis==="batch" ? input.productHours : input.runtimeHours));
  return result;
}
run('conservación comparada con Client360, menos de 5% por caso',()=>{
  const d=beverageRoom();
  const r=checkReference(d,5445);
  approx(r.thermalBreakdown.packaging,400*1.4*20/3600);
  approx(r.loads[0].detail.geometry.grossWallArea,2*(8.075+5.075)*3.0875);
  approx(r.geometry.floorArea,40);
  approx(r.air.volumeDetail.airChangesPerDay,1.8,.05);
  approx(r.thermalBreakdown.lighting,1.92);
  for (const [changes,w] of [
    [{doorOpenings:15},5324],[{doorOpenings:60},5688],[{dailyProductMass:1000},4242],
    [{dailyProductMass:3000},6649],[{doorHeight:3},5589],[{outsideRH:25},5351],
    [{outsideRH:80},5562],[{packagingPct:0},5260],[{inventoryMass:12000,dailyProductMass:3000},6742]
  ]) checkReference({...d,...changes},w);
  // Ventilation width can be edited independently of transmission area in
  // Client360, so compare only the ventilation component in this check.
  approx(engine.infiltrationLoad({...d,doorWidth:2.4}).energy,2*r.air.energy);
  approx(engine.infiltrationLoad({...d,doorOpenings:0}).energy,0);
  approx(engine.packagingEnergy({...d,dailyProductMass:0}).energy,0);
});
run('segunda cámara de 12 m³, aire a 8 °C, sin empaque',()=>{
  checkReference({...beverageRoom(),length:2,width:3,height:2,insideTemp:8,outsideTemp:35,
    soilTemp:22.7,insideRH:85,outsideRH:24.18,wallU:.25,roofU:.25,floorU:.25,doorU:1/3,
    altitudeM:0,doorWidth:.8,doorHeight:1.8,doorOpenings:40,dailyProductMass:300,
    inventoryMass:3000,productOutTemp:8,cpAbove:3.62,packagingPct:0,peopleCount:0,
    lightingDensity:0,fanWatts:100,fanHours:18,evapTemp:0,
    insulation:{wall:{thickness:100},floor:{thickness:100},roof:{thickness:100}}},783);
});
run('conservación usa horas efectivas, sin margen ni ventana de proceso heredados',()=>{
  const d=beverageRoom();
  const r=engine.calculate(d);
  const old=engine.migrateData({...d,schemaVersion:2,productHours:1,safetyMargin:65,doorProtection:1});
  assert.equal(old.schemaVersion,engine.SCHEMA_VERSION);
  assert.equal(old.safetyMargin,65);
  approx(engine.calculate(old).requiredCapacity,r.requiredCapacity);
  const net={...d,defrostCount:2,defrostMinutes:30,defrostKw:4,defrostFraction:50};
  approx(engine.calculate(net).requiredCapacity,(r.totalEnergy+2)/18);
  assert.deepEqual(engine.validateData({...d,productHours:undefined,safetyMargin:undefined}),[]);
  assert.throws(()=>engine.calculate({...d,runtimeHours:0}),RangeError);
  const frozen=engine.calculate({...d,applicationType:'Conservación de congelados',insideTemp:-18});
  assert.equal(frozen.air.method,'storage');
  approx(frozen.requiredCapacity,frozen.totalEnergy/18);
  const process=engine.calculate({...d,applicationType:'Proceso alimentario'});
  assert.equal(process.capacityBasis,'process');
  approx(process.requiredCapacity,7.434195437,1e-6);
});

// Datos controlados de Client360. La potencia de referencia está en W.
function frozenReference() {
  return {...beverageRoom(),applicationType:'Conservación de congelados',
    length:2,width:3,height:2,insideTemp:-20,outsideTemp:35,soilTemp:22.7,
    insideRH:90,outsideRH:24.18,wallU:.25,roofU:.25,floorU:.25,doorU:1/3,
    altitudeM:0,doorWidth:.8,doorHeight:1.8,doorProtection:1,doorOpenings:30,doorMinutes:.5,
    dailyProductMass:300,inventoryMass:3000,productInTemp:-5,productOutTemp:-20,
    cpAbove:3.62,cpBelow:1.96,freezingPoint:-2,packagingPct:0,peopleCount:0,
    lightingDensity:0,fanWatts:100,fanHours:18,evapTemp:-28,
    defrostMode:'estimated',defrostKw:8,defrostCount:3,defrostMinutes:20,
    insulation:{wall:{thickness:100},floor:{thickness:100},roof:{thickness:100}}};
}
run('conservación negativa y resistencia de marco en dos tamaños de cámara',()=>{
  const d=frozenReference();
  const large={...d,length:8,width:5,height:3,dailyProductMass:2400,inventoryMass:30000,
    insideTemp:-18,productOutTemp:-18,doorWidth:2,doorHeight:2.5,fanWatts:500};
  const ref=checkReference(d,1233);
  approx(ref.air.volumeDetail.airChangesPerDay,14.3,.05);
  approx(ref.thermalBreakdown.defrost,ref.totalEnergy*.075/1.075);
  approx(ref.directElectric.defrost,0);
  checkReference({...d,doorOpenings:60},1545);
  checkReference({...d,doorOpenings:60,insideTemp:-18,productOutTemp:-18},1460);
  checkReference({...d,doorOpenings:60,insideTemp:-25,productOutTemp:-25,evapTemp:-30},1763);
  checkReference(large,5662);
  checkReference({...large,doorOpenings:60},6851);
  const frame=checkReference({...large,frameWattsPerM:10},5791);
  approx(frame.directElectric.frame,2.16);
  approx(frame.thermalBreakdown.frame,2.16);
  const manual=engine.calculate({...d,defrostMode:'manual',defrostFraction:60});
  approx(manual.directElectric.defrost,8);
  approx(manual.thermalBreakdown.defrost,4.8);
  approx(engine.calculate({...d,defrostMode:'none'}).thermalBreakdown.defrost,0);
});
run('sala y precámara toman el mayor entre caudal de aire nuevo y aperturas',()=>{
  const work={...frozenReference(),applicationType:'Sala de trabajo',insideTemp:12,insideRH:85,
    productInTemp:0,productOutTemp:12,dailyProductMass:0,inventoryMass:1200,peopleCount:1,
    peopleWatts:200,peopleHours:12,lightingDensity:10,lightingHours:12,
    defrostMode:'none',freshAirM3H:29.424,evapTemp:4};
  const ante={...work,applicationType:'Precámara',insideTemp:10,productInTemp:25,productOutTemp:21.8,
    dailyProductMass:3000,inventoryMass:600,peopleWatts:212,auxiliaryWatts:40,auxiliaryHours:8};
  const r=checkReference(work,886);
  approx(r.air.infiltratedVolume,29.424*24);
  checkReference(ante,1536);
  checkReference({...ante,freshAirM3H:0},1178);
});
run('preenfriamiento y ultracongelación con un ciclo diario de 4, 8, 12 o 18 horas',()=>{
  const batch={...frozenReference(),dailyProductMass:1200,inventoryMass:1200,productInTemp:25,
    insideTemp:-18,productOutTemp:-18,doorOpenings:1,doorMinutes:1.2,fanWatts:1000,
    applicationType:'Blast freezer',latentHeat:.80*engine.WATER_LATENT_KJ_KG,
    peopleHours:0,lightingHours:0,auxiliaryHours:0,pumpHours:0};
  for (const [productHours,blastW,chillW] of [[18,9717,2862],[12,13793,3632],[8,19907,4787],[4,38248,8248]]) {
    const r=checkReference({...batch,productHours},blastW);
    assert.equal(r.capacityBasis,'batch');
    approx(r.thermalBreakdown.fans,productHours);
    approx(r.availability.availableHours,productHours);
    checkReference({...batch,applicationType:'Preenfriamiento',productHours,insideTemp:3,
      productOutTemp:3,insideRH:85,evapTemp:-4},chillW);
  }
});
run('el tipo de instalación no altera la carga y los ciclos especiales requieren COP para el consumo',()=>{
  const d=frozenReference(), reference=engine.calculate(d);
  for(const systemType of ['Expansión directa','Rack de compresores','Sistema secundario','Recirculación bombeada','CO₂ transcrítico','Dos etapas']){
    const r=engine.calculate({...d,systemType});
    approx(r.requiredCapacity,reference.requiredCapacity);
    if(engine.requiresCatalog({systemType})){
      assert.equal(r.monthlyCost,null);
      assert.equal(r.estimatedCop,null);
      const known=engine.calculate({...d,systemType,explicitCop:1.5});
      approx(known.compressorKwhDay,known.totalEnergy/1.5);
    }
  }
});
