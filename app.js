// Eleventa — front-end simulation (vanilla JS)
// This simulates a real-time feed. Replace simulatedUpdate() with a real websocket handler
// when you have a backend.

const ELEVATOR_COUNT = 6;
let elevators = [];
let simRunning = true;
let simInterval = null;

function nowStr() {
  return new Date().toLocaleTimeString();
}

function logEvent(text, level = 'info') {
  const container = document.getElementById('eventLog');
  const entry = document.createElement('div');
  entry.innerHTML = `<small class="text-muted">${nowStr()}</small> — ${text}`;
  if (level === 'warn') entry.classList.add('text-warning');
  if (level === 'err') entry.classList.add('text-danger');
  container.prepend(entry);
  // keep log trimmed
  while (container.children.length > 200) container.removeChild(container.lastChild);
}

function randomBetween(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }

function initElevators() {
  elevators = [];
  for (let i=1;i<=ELEVATOR_COUNT;i++){
    elevators.push({
      id: `E-${String(i).padStart(2,'0')}`,
      floor: randomBetween(1,20),
      targetFloor: null,
      status: 'idle', // idle, running, maintenance, fault
      direction: '—',
      door: 'closed', // open, closed
      loadKg: randomBetween(0,900),
      tempC: randomBetween(22,40),
      lastUpdated: new Date()
    });
  }
  renderAll();
  logEvent(`Initialized ${ELEVATOR_COUNT} elevators`);
}

function renderAll(){
  renderSummary();
  renderGrid();
  renderTable();
  document.getElementById('lastUpdate').innerText = `Last update: ${nowStr()}`;
}

function renderSummary() {
  const s = document.getElementById('summary');
  const running = elevators.filter(e=>e.status==='running').length;
  const idle = elevators.filter(e=>e.status==='idle').length;
  const fault = elevators.filter(e=>e.status==='fault').length;
  s.innerHTML = `Elevators: <strong>${elevators.length}</strong> — Running: <span class="text-primary">${running}</span>, Idle: <span class="text-success">${idle}</span>, Faults: <span class="text-danger">${fault}</span>`;
}

function cardStatusClass(status){
  if(status==='running') return 'status-running';
  if(status==='idle') return 'status-idle';
  if(status==='maintenance') return 'status-maint';
  if(status==='fault') return 'status-fault';
  return '';
}

function renderGrid(){
  const container = document.getElementById('elevatorGrid');
  container.innerHTML = '';
  elevators.forEach(e=>{
    const col = document.createElement('div');
    col.className = 'col-md-6 col-lg-4';
    col.innerHTML = `
      <div class="card elevator-card mb-3">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <h5 class="card-title mb-1">${e.id}</h5>
              <div class="${cardStatusClass(e.status)}">${e.status.toUpperCase()}</div>
            </div>
            <div class="text-end">
              <div class="fs-4">${e.floor}</div>
              <div class="badge bg-light text-dark badge-direction">${e.direction}</div>
            </div>
          </div>

          <div class="mt-3 d-flex justify-content-between">
            <small>Door: <strong>${e.door}</strong></small>
            <small>Load: <strong>${e.loadKg} kg</strong></small>
            <small>Temp: <strong>${e.tempC}°C</strong></small>
          </div>

          <div class="mt-3 d-flex gap-2">
            <button class="btn btn-sm btn-outline-primary" onclick="sendCommand('${e.id}','callTo',1)">Call to 1</button>
            <button class="btn btn-sm btn-outline-danger" onclick="sendCommand('${e.id}','stop')">Stop</button>
            <button class="btn btn-sm btn-outline-warning" onclick="sendCommand('${e.id}','maintenance')">Maintenance</button>
          </div>
        </div>
      </div>
    `;
    container.appendChild(col);
  });
}

function renderTable(){
  const tbody = document.querySelector('#telemetryTable tbody');
  tbody.innerHTML = '';
  elevators.forEach(e=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${e.id}</td>
      <td class="${cardStatusClass(e.status)}">${e.status}</td>
      <td>${e.floor}</td>
      <td>${e.direction}</td>
      <td>${e.door}</td>
      <td>${e.loadKg}</td>
      <td>${e.tempC}</td>
    `;
    tbody.appendChild(tr);
  });
}

function simulatedUpdate(){
  // randomly change a few elevators each tick
  const count = randomBetween(1,3);
  for (let i=0;i<count;i++){
    const e = elevators[randomBetween(0,elevators.length-1)];
    if (!e) continue;

    // simulate fault rarely
    if (Math.random() < 0.03) {
      e.status = 'fault';
      e.direction = '—';
      e.door = 'open';
      logEvent(`${e.id} reported FAULT!`, 'err');
      continue;
    }

    // if running, move towards target or pick a target
    if (e.status === 'running' && e.targetFloor != null) {
      if (e.floor < e.targetFloor){
        e.floor += 1;
        e.direction = 'UP';
      } else if (e.floor > e.targetFloor){
        e.floor -= 1;
        e.direction = 'DOWN';
      } else {
        // arrived
        e.status = 'idle';
        e.direction = '—';
        e.door = 'open';
        e.targetFloor = null;
        logEvent(`${e.id} arrived at floor ${e.floor}`);
      }
    } else if (e.status === 'idle') {
      // sometimes start moving
      if (Math.random() < 0.35){
        e.targetFloor = randomBetween(1,20);
        if (e.targetFloor !== e.floor){
          e.status = 'running';
          e.direction = e.targetFloor > e.floor ? 'UP' : 'DOWN';
          e.door = 'closed';
          logEvent(`${e.id} moving to ${e.targetFloor}`);
        }
      } else {
        // just idle; maybe door opens/closes
        e.door = Math.random() < 0.2 ? 'open' : 'closed';
      }
    } else if (e.status === 'maintenance'){
      // maintenance cools down temp
      e.tempC = Math.max(e.tempC - 0.1, 20);
    }

    // load and temp fluctuate
    e.loadKg = Math.max(0, e.loadKg + randomBetween(-30,30));
    e.tempC = Math.max(20, Math.min(60, (e.tempC + (Math.random()-0.5) * 1.5).toFixed(1)));
    e.lastUpdated = new Date();
  }

  renderAll();
}

function sendCommand(id, cmd, arg=null){
  const e = elevators.find(x=>x.id===id);
  if (!e) return;
  if (cmd === 'callTo') {
    e.targetFloor = arg || randomBetween(1,20);
    e.status = 'running';
    e.direction = e.targetFloor > e.floor ? 'UP' : 'DOWN';
    e.door = 'closed';
    logEvent(`Command: ${id} callTo ${e.targetFloor}`);
  } else if (cmd === 'stop') {
    e.status = 'idle';
    e.direction = '—';
    e.door = 'open';
    e.targetFloor = null;
    logEvent(`Command: ${id} stopped`, 'warn');
  } else if (cmd === 'maintenance') {
    e.status = 'maintenance';
    e.door = 'open';
    e.direction = '—';
    logEvent(`Command: ${id} set to maintenance`, 'warn');
  }
  renderAll();
}


function startSimulation(){
  if (simInterval) clearInterval(simInterval);
  simInterval = setInterval(()=>{
    if (simRunning) simulatedUpdate();
  }, 1200);
}

document.getElementById('simulateToggle').addEventListener('click', function(){
  simRunning = !simRunning;
  this.innerText = simRunning ? 'Pause Simulation' : 'Resume Simulation';
  logEvent(`Simulation ${simRunning ? 'resumed' : 'paused'}`);
});

document.getElementById('addAlertBtn').addEventListener('click', ()=>{
  const e = elevators[randomBetween(0,elevators.length-1)];
  e.status = 'fault';
  e.door = 'open';
  logEvent(`Manual alert: ${e.id} fault triggered`, 'err');
  renderAll();
});

document.getElementById('resetBtn').addEventListener('click', ()=>{
  initElevators();
});

window.addEventListener('load', ()=>{
  initElevators();
  startSimulation();
});
