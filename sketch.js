// Simulation State
let bottomTank;
let topTank; // National Income (Y)
let govTank; // Government (Taxes -> Spending)
let bankTank; // Bank (Savings -> Investment)

// UI
let pumpSpeedSlider;
let taxRateSlider;
let savingsRateSlider;
let divControls;

// Constants
const GOV_SPENDING_RATE = 0.02; // Fixed valve opening for G
const INVESTMENT_RATE = 0.02;   // Fixed valve opening for I
const TANK_WIDTH = 120;
const TANK_HEIGHT = 150;
const PIPE_THICKNESS = 8;
const WATER_COLOR = '#00A8E8';
const BG_COLOR = '#222222';

class Tank {
  constructor(x, y, w, h, label, color = WATER_COLOR) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.label = label;
    this.color = color;
    this.volume = 0;
    this.maxVolume = 1000; // Arbitrary scale
    
    // Wave animation offsets
    this.waveOffset = random(0, 100);
  }

  update() {
    // No internal physics, volume is managed by main loop
  }

  show() {
    push();
    translate(this.x, this.y);

    // 1. Draw Container Outline
    stroke(255);
    strokeWeight(2);
    noFill();
    rect(0, 0, this.w, this.h);

    // 2. Draw Water
    // Calculate liquid height based on volume
    // Clamping visual height to max height for safety, though volume can technically exceed
    let liquidHeight = map(this.volume, 0, this.maxVolume, 0, this.h);
    liquidHeight = constrain(liquidHeight, 0, this.h);

    if (liquidHeight > 1) {
      fill(this.color);
      noStroke();
      
      beginShape();
      // Start at bottom right
      vertex(this.w, this.h);
      // Bottom left
      vertex(0, this.h);
      
      // Top surface (Sine wave)
      let surfaceY = this.h - liquidHeight;
      for (let x = 0; x <= this.w; x += 5) {
        // Simple sine wave: y = amplitude * sin(frequency * x + time)
        let waveY = surfaceY + sin(x * 0.05 + frameCount * 0.1 + this.waveOffset) * 3;
        vertex(x, waveY);
      }
      endShape(CLOSE);
    }

    // 3. Label
    fill(255);
    noStroke();
    textAlign(CENTER, BOTTOM);
    textSize(14);
    text(`${this.label}
Vol: ${this.volume.toFixed(0)}`, this.w / 2, -10);

    pop();
  }
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  
  // Initialize Controls
  divControls = select('#controls');
  if (!divControls) {
      divControls = createDiv('').id('controls');
      divControls.position(20, windowHeight - 150);
      divControls.style('background', 'rgba(0,0,0,0.5)');
      divControls.style('padding', '10px');
      divControls.style('border-radius', '8px');
      divControls.style('color', 'white');
  }

  // Helper to create labelled slider
  function createLabelledSlider(label, min, max, val, step) {
      let container = createDiv();
      container.parent(divControls);
      container.style('margin-bottom', '5px');
      
      let lab = createSpan(label + ': ');
      lab.parent(container);
      lab.style('display', 'inline-block');
      lab.style('width', '140px');
      
      let s = createSlider(min, max, val, step);
      s.parent(container);
      return s;
  }

  pumpSpeedSlider = createLabelledSlider('Pump Speed (Velocity)', 0, 50, 15, 1);
  taxRateSlider = createLabelledSlider('Tax Rate', 0, 1, 0.2, 0.01);
  savingsRateSlider = createLabelledSlider('Savings Rate', 0, 1, 0.2, 0.01);

  // Initialize Tanks (Layout based on window size)
  let cx = width / 2;
  let cy = height / 2;

  // Top Tank (Income) - Visually smaller? or standard.
  topTank = new Tank(cx - TANK_WIDTH/2, 50, TANK_WIDTH, 100, "Nat. Income (Y)");
  
  // Bottom Tank (Transactions) - Large
  bottomTank = new Tank(cx - TANK_WIDTH/2, height - 200, TANK_WIDTH, 150, "Transactions (M)");
  bottomTank.maxVolume = 2000;
  bottomTank.volume = 1500; // Initial Money Supply

  // Gov Tank (Left)
  govTank = new Tank(cx - TANK_WIDTH * 2.5, cy - 50, TANK_WIDTH, 120, "Gov (Taxes)");

  // Bank Tank (Right)
  bankTank = new Tank(cx + TANK_WIDTH * 1.5, cy - 50, TANK_WIDTH, 120, "Bank (Savings)");
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  // Re-layout could be added here, but for simplicity we rely on initial setup or reload
  let cx = width / 2;
  let cy = height / 2;
  topTank.x = cx - TANK_WIDTH/2;
  bottomTank.x = cx - TANK_WIDTH/2;
  govTank.x = cx - TANK_WIDTH * 2.5;
  bankTank.x = cx + TANK_WIDTH * 1.5;
}

function drawPipe(x1, y1, x2, y2, flowAmount, color = WATER_COLOR) {
    stroke(100); // Pipe casing
    strokeWeight(PIPE_THICKNESS + 2);
    line(x1, y1, x2, y2);
    
    if (flowAmount > 0.1) {
        stroke(color);
        strokeWeight(PIPE_THICKNESS);
        line(x1, y1, x2, y2);
    }
}

// Function to draw complex path pipes (Manhattan style or direct)
function drawFlowLine(x1, y1, x2, y2, flow, label) {
    // Simple direct line for now, can be improved to orthogonal
    drawPipe(x1, y1, x2, y2, flow);
    
    // Draw flow label
    if (label) {
        fill(200);
        noStroke();
        textSize(10);
        text(label, (x1+x2)/2, (y1+y2)/2 - 5);
    }
}

function draw() {
  background(34); // #222

  // --- 1. Physics / Logic Step ---

  // Parameters
  let pumpSpeed = pumpSpeedSlider.value();
  let taxRate = taxRateSlider.value();
  let savingsRate = savingsRateSlider.value();

  // A. Pump: Bottom -> Top
  let pumpFlow = 0;
  if (bottomTank.volume > 0) {
      pumpFlow = min(bottomTank.volume, pumpSpeed);
      bottomTank.volume -= pumpFlow;
      topTank.volume += pumpFlow;
  }

  // Capture Income Volume for visual before we drain it
  let incomeVol = topTank.volume;

  // B. Split Income (Y) -> Tax & Disposable
  let taxFlow = incomeVol * taxRate;
  let disposableFlow = incomeVol - taxFlow;

  // C. Split Disposable -> Savings & Consumption
  let savingsFlow = disposableFlow * savingsRate;
  let consumptionFlow = disposableFlow - savingsFlow;

  // Distribute Outflows from Top Tank (Instantaneous)
  // 1. Tax -> Gov
  govTank.volume += taxFlow;
  
  // 2. Savings -> Bank
  bankTank.volume += savingsFlow;

  // 3. Consumption -> Bottom (Direct return loop)
  bottomTank.volume += consumptionFlow;
  
  // Empty Top Tank (it's a flow node)
  topTank.volume = 0; 
  // Visually, we might want to show it 'full' of the flow amount for this frame
  // So we'll assign it back solely for the draw call, then reset next frame? 
  // Better: The Tank.show() uses this.volume. Let's set it to incomeVol just for display.
  // But wait, if we set it to incomeVol, it might look like it's accumulating if income is high.
  // Let's just visualize the 'flow' passing through. We'll set topTank.volume = incomeVol * 5 (scale factor for visibility)
  // strictly for visual purposes.
  topTank.volume = incomeVol * 10; // Artificial visual hold

  // D. Injections (Gov & Bank -> Bottom)
  // "Valve * Volume" logic
  let govSpending = govTank.volume * GOV_SPENDING_RATE;
  govTank.volume -= govSpending;
  bottomTank.volume += govSpending;

  let investment = bankTank.volume * INVESTMENT_RATE;
  bankTank.volume -= investment;
  bottomTank.volume += investment;


  // --- 2. Draw Step ---

  // Connect Tanks with Pipes
  // Coordinates for connections
  let topCenter = {x: topTank.x + topTank.w/2, y: topTank.y + topTank.h};
  let bottomTop = {x: bottomTank.x + bottomTank.w/2, y: bottomTank.y};
  let govRight = {x: govTank.x + govTank.w, y: govTank.y + govTank.h/2};
  let govBottom = {x: govTank.x + govTank.w/2, y: govTank.y + govTank.h};
  let bankLeft = {x: bankTank.x, y: bankTank.y + bankTank.h/2};
  let bankBottom = {x: bankTank.x + bankTank.w/2, y: bankTank.y + bankTank.h};
  let bottomCenter = {x: bottomTank.x + bottomTank.w/2, y: bottomTank.y + bottomTank.h/2};

  // 1. Pump Pipe (Bottom -> Top)
  // Draw up the side
  stroke(100); strokeWeight(PIPE_THICKNESS+2); noFill();
  line(bottomTank.x - 20, bottomTank.y + 50, bottomTank.x - 20, topTank.y + 50);
  line(bottomTank.x - 20, topTank.y + 50, topTank.x, topTank.y + 50);
  // Visual Flow
  if (pumpFlow > 0) {
      stroke(WATER_COLOR); strokeWeight(PIPE_THICKNESS);
      line(bottomTank.x - 20, bottomTank.y + 50, bottomTank.x - 20, topTank.y + 50);
      line(bottomTank.x - 20, topTank.y + 50, topTank.x, topTank.y + 50);
  }

  // 2. Tax Pipe (Top -> Gov)
  drawFlowLine(topTank.x, topTank.y + 80, govTank.x + govTank.w/2, govTank.y, taxFlow, "Tax");

  // 3. Disposable/Consumption Pipe (Top -> Bottom) - Central Spine
  // Visualizing the main flow down
  drawFlowLine(topCenter.x, topCenter.y, bottomTop.x, bottomTop.y, consumptionFlow, "Consumption");

  // 4. Savings Pipe (Flow from the main spine to Bank)
  // Physically, this splits from the Consumption line. 
  // Let's draw a line from Top Tank bottom to Bank
  drawFlowLine(topTank.x + topTank.w, topTank.y + 80, bankTank.x + bankTank.w/2, bankTank.y, savingsFlow, "Savings");

  // 5. Gov Injection (Gov -> Bottom)
  drawFlowLine(govBottom.x, govBottom.y, bottomTank.x + 20, bottomTank.y, govSpending, "Gov Spending");

  // 6. Investment Injection (Bank -> Bottom)
  drawFlowLine(bankBottom.x, bankBottom.y, bottomTank.x + bottomTank.w - 20, bottomTank.y, investment, "Investment");


  // Draw Tanks
  topTank.show();
  bottomTank.show();
  govTank.show();
  bankTank.show();

  // Reset topTank volume logically (though we overwrote it for display, next frame we calculate fresh)
  topTank.volume = 0;
}
