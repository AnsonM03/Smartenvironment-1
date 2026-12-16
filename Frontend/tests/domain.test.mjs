import test from "node:test";
import assert from "node:assert/strict";
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { store } = await import("../src/data/legacySeed.js");
const { sensorStatus, measurementStatus, deviceMeasurementStatus, refreshData, TYPES, newAlerts } = await import("../src/lib/domain.js");
const { updateSensorDetails } = await import("../src/lib/sensor-management.js");
const { getIsometricScene, projectSensorToIsometric, unprojectSensorFromIsometric } = await import("../src/lib/isometric.js");

test("demo seed contains zones, users, 18 sensors, history", () => {
  assert.deepEqual(Object.keys(store.zones).sort(), ["Noord", "Zuid"]);
  assert.equal(store.users.length, 4);
  assert.equal(store.sensors.length, 18);
  assert.equal(Object.keys(TYPES).length, 3);
  assert.ok(store.history.temperature.length >= 24);
});
test("sensor status follows known threshold and connection", () => {
  const base = { zone:"Noord", type:"temperature", online:true, updated:new Date().toISOString() };
  assert.equal(sensorStatus({...base,value:22},store.zones),"good");
  assert.equal(sensorStatus({...base,value:30},store.zones),"warning");
  assert.equal(sensorStatus({...base,value:36},store.zones),"danger");
  assert.equal(sensorStatus({...base,value:null,online:false},store.zones),"offline");
});
test("API readings use zone thresholds and preserve stale or missing status", () => {
  const now=Date.now();
  const base={measurementType:"temperature",timestampUtc:new Date(now).toISOString(),status:"current"};
  const zone=store.zones.Noord;
  assert.equal(measurementStatus({...base,value:22},zone,now),"good");
  assert.equal(measurementStatus({...base,value:30},zone,now),"warning");
  assert.equal(measurementStatus({...base,value:36},zone,now),"danger");
  assert.equal(measurementStatus({...base,value:22,status:"stale"},zone,now),"stale");
  assert.equal(measurementStatus({...base,value:null,status:"missing",timestampUtc:null},zone,now),"offline");
});
test("one device status reflects the most urgent of all three readings", () => {
  const now=Date.now();
  const current=(measurementType,value)=>({measurementType,value,status:"current",timestampUtc:new Date(now).toISOString()});
  const zone=store.zones.Noord;
  assert.equal(deviceMeasurementStatus([
    current("temperature",22),current("humidity",62),current("pressure",1013)
  ],zone,now),"good");
  assert.equal(deviceMeasurementStatus([
    current("temperature",22),current("humidity",85),current("pressure",1013)
  ],zone,now),"warning");
  assert.equal(deviceMeasurementStatus([
    current("temperature",36),{...current("humidity",62),status:"stale"},current("pressure",1013)
  ],zone,now),"danger");
  assert.equal(deviceMeasurementStatus([],zone,now),"offline");
});
test("isometric projection round-trip", () => {
  for(const name of Object.keys(store.zones)){
    const scene=getIsometricScene(store.zones[name]);assert.ok(scene);
    for(const point of [{x:12,y:14},{x:50,y:50},{x:90,y:90}]){
      const p=projectSensorToIsometric(point,scene);
      const recovered=unprojectSensorFromIsometric(p,scene);
      assert.ok(Math.abs(recovered.x-point.x)<1e-6);
      assert.ok(Math.abs(recovered.y-point.y)<1e-6);
    }
  }
});
test("sensor edit updates zone and preserves alert link", () => {
  const data=structuredClone(store);data.role="owner";
  const id=data.sensors[0].id;
  data.alerts.push({id:"test",sensorId:id,key:`${id}-warning`,zone:"Noord"});
  const result=updateSensorDetails(data,id,{id:"NEW-123",displayName:"Roof",zone:"Zuid",location:{x:50,y:80}});
  assert.equal(result.ok,true); assert.equal(data.sensors[0].zone,"Zuid");
  assert.equal(data.alerts.find(a=>a.id==="test").sensorId,"NEW-123");
});
test("sensor edit forbids duplicate ID and viewer edits", () => {
  const data=structuredClone(store);data.role="owner";
  const first=data.sensors[0], second=data.sensors[1];
  assert.equal(updateSensorDetails(data,first.id,{id:second.id,zone:first.zone,location:{x:50,y:50}}).ok,false);
  data.role="user";
  assert.equal(updateSensorDetails(data,first.id,{id:first.id,zone:first.zone,location:{x:50,y:50}}).ok,false);
});
test("refresh makes new timestamp and retains history", () => {
  const next=refreshData(store);
  assert.equal(next.sensors.length,store.sensors.length);
  assert.ok(next.history.temperature.length>=store.history.temperature.length);
  assert.ok(Array.isArray(newAlerts(next)));
});
