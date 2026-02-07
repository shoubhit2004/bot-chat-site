// Core Globals
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
document.getElementById('canvas-container').appendChild(canvas);

let width = window.innerWidth;
let height = window.innerHeight;

// Robot State
let robot = {
    x: width / 2,
    y: height / 2,
    baseY: height / 2, // For floating
    scale: 1,
    angleHead: 0,
    angleBody: 0,
    angleArmLeft: 0.2, // Initial resting angle
    angleArmRight: -0.2, // Initial resting angle
    eyeOpenness: 1, // 0 to 1
    mouthSmile: 0, // 0 = straight, 1 = full smile
    eyeColor: '#00f3ff',
    glowIntensity: 20, // Default shadowBlur
    eyeOffsetX: 0,
    eyeOffsetY: 0,
    style: 'classic' // classic, retro, orb, neko, titan
};

// Interaction State
const STATE = {
    isSleeping: false,
    isPerformingTrick: false,
    isDizzy: false,
    isSeriousMode: false,
    isHandsUpMode: false, // New interactive mode
    isHoveringMenu: false,
    rotationAccumulator: 0,
    lastMouseAngle: 0,
    lastInteraction: Date.now(),
    lastEasterEgg: 0, // Timestamp for cooldown
    lastJokeIndex: -1,
    mood: 'NEUTRAL',
    cursorSpeed: 0,
    lastCursorPos: { x: 0, y: 0 },
    mouse: { x: width / 2, y: height / 2 }
};

const COLORS = {
    primary: '#00f3ff',
    accent: '#ff00ff',
    alert: '#ff3333',
    dark: '#111122',
    white: '#ffffff'
};

// DOM Elements
const uiSystemStatus = document.getElementById('system-status');
const uiMood = document.getElementById('robot-mood');
const chatHistory = document.getElementById('chat-history');
const userInput = document.getElementById('user-input');
const tricksMenu = document.getElementById('tricks-menu');
const seriousToggleBtn = document.getElementById('serious-toggle');
const themeSelect = document.getElementById('theme-select');
const robotSelect = document.getElementById('robot-select');

const THEMES = {
    default: {
        primary: '#00f3ff',
        accent: '#ff00ff',
        bg: '#050510',
        glassBorder: 'rgba(255, 255, 255, 0.1)'
    },
    matrix: {
        primary: '#00ff41',
        accent: '#008f11',
        bg: '#000000',
        glassBorder: 'rgba(0, 255, 65, 0.2)'
    },
    sunset: {
        primary: '#ff9e00', // Orange
        accent: '#ff0055', // Pink Red
        bg: '#1a0b00',
        glassBorder: 'rgba(255, 158, 0, 0.2)'
    },
    ice: {
        primary: '#e0ffff', // Light Cyan
        accent: '#00ffff', // Cyan
        bg: '#0a1a2a',
        glassBorder: 'rgba(224, 255, 255, 0.2)'
    },
    royal: {
        primary: '#9d00ff', // Purple
        accent: '#ff00d4', // Magenta
        bg: '#120024',
        glassBorder: 'rgba(157, 0, 255, 0.2)'
    }
};

// --- Initialization ---
function init() {
    initParticles(); // Initialize particles
    window.addEventListener('resize', onWindowResize);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('click', onDocumentClick);

    // Theme Selector
    if (themeSelect) {
        themeSelect.addEventListener('change', (e) => {
            applyTheme(e.target.value);
            e.target.blur();
        });
    }

    // Robot Style Selector
    if (robotSelect) {
        robotSelect.addEventListener('change', (e) => {
            robot.style = e.target.value;
            addMessage('robot', `Transformation initiated: ${e.target.value.toUpperCase()} MODEL.`);
            e.target.blur();
        });
    }

    // Chat Fixed Listener
    userInput.addEventListener('keydown', onChatKeyDown);

    // Serious Toggle
    if (seriousToggleBtn) seriousToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSeriousMode();
    });

    // Tricks Menu Hover
    tricksMenu.addEventListener('mouseenter', () => STATE.isHoveringMenu = true);
    tricksMenu.addEventListener('mouseleave', () => STATE.isHoveringMenu = false);

    // Tricks Menu Buttons
    document.querySelectorAll('.trick-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cmd = btn.dataset.cmd;
            handleCommand('!' + cmd);
        });
    });

    onWindowResize();
    animate();

    startFloating();

    setInterval(checkIdleState, 1000);

    // Initial Info Message
    setTimeout(() => {
        addMessage('robot', "Type <strong>!tasks</strong> to open the command menu.");
    }, 800);
}

function startFloating() {
    // Ensure we don't stack floating tweens
    gsap.killTweensOf(robot, "y");
    gsap.to(robot, {
        y: robot.baseY - 20,
        duration: 2,
        yoyo: true,
        repeat: -1,
        ease: "sine.inOut"
    });
}

// --- Particles ---
const particles = [];
const particleCount = 50;

class Particle {
    constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.vx = (Math.random() - 0.5) * 0.5;
        this.vy = (Math.random() - 0.5) * 0.5;
        this.size = Math.random() * 2 + 1;
        this.color = Math.random() > 0.5 ? COLORS.primary : COLORS.accent;
        this.baseAlpha = Math.random() * 0.5 + 0.1;
        this.alpha = this.baseAlpha;
    }

    update() {
        // Normal movement
        this.x += this.vx;
        this.y += this.vy;

        // Repulsion from mouse
        const dx = this.x - STATE.mouse.x;
        const dy = this.y - STATE.mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const repulsionRadius = 150;

        if (dist < repulsionRadius) {
            const force = (repulsionRadius - dist) / repulsionRadius;
            const angle = Math.atan2(dy, dx);
            this.x -= Math.cos(angle) * force * 5; // Move away
            this.y -= Math.sin(angle) * force * 5;
            this.alpha = Math.min(this.baseAlpha + force, 1); // Brighten when close
        } else {
            this.alpha = this.baseAlpha;
        }

        // Screen wrap
        if (this.x < 0) this.x = width;
        if (this.x > width) this.x = 0;
        if (this.y < 0) this.y = height;
        if (this.y > height) this.y = 0;
    }

    draw() {
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

function initParticles() {
    particles.length = 0;
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }
}

// --- Drawing Logic ---

function draw() {
    // Clear Screen
    ctx.clearRect(0, 0, width, height);

    // Draw Particles (Background)
    particles.forEach(p => p.draw());

    // Draw Holographic Grid Floor (Simple perspective lines)
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < width; i += 50) {
        ctx.moveTo(i, height / 2 + 100);
        ctx.lineTo(i - (i - width / 2) * 2, height);
    }
    for (let i = height / 2 + 100; i < height; i += 40) {
        ctx.moveTo(0, i);
        ctx.lineTo(width, i);
    }
    ctx.stroke();

    // Draw Robot
    ctx.save();
    ctx.translate(robot.x, robot.y);
    ctx.scale(robot.scale, robot.scale);

    // Glow Effect
    ctx.shadowBlur = robot.glowIntensity;
    ctx.shadowColor = robot.eyeColor;

    // Dispatch Drawing based on style
    switch (robot.style) {
        case 'retro': drawRobotRetro(ctx); break;
        case 'orb': drawRobotOrb(ctx); break;
        case 'neko': drawRobotNeko(ctx); break;
        case 'titan': drawRobotTitan(ctx); break;
        case 'classic': default: drawRobotClassic(ctx); break;
    }

    ctx.restore(); // End Robot

    if (STATE.isSleeping) {
        drawSleepZzz();
    }
}

// --- Specific Robot Styles ---

// 1. Classic Bot
function drawRobotClassic(ctx) {
    // Body
    ctx.save();
    ctx.rotate(robot.angleBody);
    ctx.fillStyle = '#1a1a2e';
    ctx.strokeStyle = COLORS.primary;
    roundRect(ctx, -60, 0, 120, 100, 20);
    ctx.fill();
    ctx.stroke();

    // Tech Details
    ctx.fillStyle = COLORS.primary;
    ctx.fillRect(-20, 30, 40, 5);
    ctx.restore();

    // Head
    ctx.save();
    ctx.translate(0, -10); // Neck pivot
    ctx.rotate(robot.angleHead);

    // Head Shape
    ctx.fillStyle = '#0a0a15';
    ctx.beginPath();
    ctx.arc(0, -60, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Visor
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(0, -60, 55, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, 0, -60);

    // Antenna
    ctx.shadowBlur = 10;
    ctx.strokeStyle = COLORS.primary;
    ctx.beginPath();
    ctx.moveTo(0, -130);
    ctx.lineTo(0, -160);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -165, 5, 0, Math.PI * 2);
    ctx.fillStyle = robot.eyeColor;
    ctx.fill();

    // Mouth
    drawMouth(ctx, 0, -30);

    ctx.restore();

    // Arms
    drawArm(ctx, -90, 40, robot.angleArmLeft);
    drawArm(ctx, 90, 40, robot.angleArmRight);
}

// 2. Retro TV Bot
function drawRobotRetro(ctx) {
    // Body - Boxy
    ctx.save();
    ctx.rotate(robot.angleBody);
    ctx.fillStyle = '#222';
    ctx.strokeStyle = COLORS.primary;
    ctx.fillRect(-50, 0, 100, 90);
    ctx.strokeRect(-50, 0, 100, 90);

    // Grills
    ctx.fillStyle = '#111';
    for (let i = 0; i < 3; i++) {
        ctx.fillRect(-40 + i * 30, 70, 20, 10);
    }
    ctx.restore();

    // Head - TV Shape
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate(robot.angleHead);

    ctx.fillStyle = '#151515';
    roundRect(ctx, -70, -120, 140, 110, 10); // TV Head
    ctx.fill();
    ctx.stroke();

    // Screen
    ctx.fillStyle = '#000';
    roundRect(ctx, -60, -110, 120, 90, 5);
    ctx.fill();

    drawEyes(ctx, 0, -65);
    drawMouth(ctx, 0, -35); // Lower mouth for TV

    // Rabbit Ears Antenna
    ctx.beginPath();
    ctx.moveTo(-30, -120);
    ctx.lineTo(-60, -170);
    ctx.moveTo(30, -120);
    ctx.lineTo(60, -170);
    ctx.stroke();

    ctx.restore();

    // Arms - Simple Clamps
    drawArm(ctx, -70, 30, robot.angleArmLeft, 'clamp');
    drawArm(ctx, 70, 30, robot.angleArmRight, 'clamp');
}

// 3. Orb Drone
function drawRobotOrb(ctx) {
    // No separate body/head really, just one big orb, but we can treat it as Head for rotation
    ctx.save();
    ctx.rotate(robot.angleHead * 0.5); // Slower rotate

    // Main Sphere
    ctx.fillStyle = '#0f0f1f';
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.primary;
    ctx.stroke();

    // Inner Rings
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 90, 30, Math.PI / 4, 0, Math.PI * 2);
    ctx.stroke();

    // Eye (Cyclops or Normal? Let's keep normal for expression support)
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.rect(-60, -20, 120, 40); // Visor band
    ctx.fill();

    drawEyes(ctx, 0, 0);
    drawMouth(ctx, 0, 40);

    ctx.restore();

    // Floating detached hands
    drawArm(ctx, -100, 20, robot.angleArmLeft, 'float');
    drawArm(ctx, 100, 20, robot.angleArmRight, 'float');
}

// 4. Neko Cat Bot
function drawRobotNeko(ctx) {
    // Body - Sleek
    ctx.save();
    ctx.rotate(robot.angleBody);
    ctx.fillStyle = '#1a1a2e';
    ctx.strokeStyle = COLORS.primary;
    // Egg shape body
    ctx.beginPath();
    ctx.ellipse(0, 50, 50, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail
    ctx.beginPath();
    ctx.moveTo(40, 80);
    ctx.quadraticCurveTo(80, 80, 90, 40);
    ctx.stroke();
    ctx.restore();

    // Head
    ctx.save();
    ctx.translate(0, -20);
    ctx.rotate(robot.angleHead);

    // Head Shape (Round with ears)
    ctx.fillStyle = '#0a0a15';
    ctx.beginPath();
    ctx.arc(0, -50, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    ctx.beginPath();
    ctx.moveTo(-50, -90);
    ctx.lineTo(-20, -100); // Tip
    ctx.lineTo(-10, -50); // Base
    ctx.fill();
    ctx.stroke(); // Left Ear

    ctx.beginPath();
    ctx.moveTo(50, -90);
    ctx.lineTo(20, -100); // Tip
    ctx.lineTo(10, -50); // Base
    ctx.fill();
    ctx.stroke(); // Right Ear

    // Face
    drawEyes(ctx, 0, -50);

    // Whiskers
    ctx.strokeStyle = COLORS.primary;
    ctx.beginPath();
    ctx.moveTo(40, -40); ctx.lineTo(70, -45);
    ctx.moveTo(40, -30); ctx.lineTo(70, -30);
    ctx.moveTo(-40, -40); ctx.lineTo(-70, -45);
    ctx.moveTo(-40, -30); ctx.lineTo(-70, -30);
    ctx.stroke();

    drawMouth(ctx, 0, -20);

    ctx.restore();

    drawArm(ctx, -60, 40, robot.angleArmLeft);
    drawArm(ctx, 60, 40, robot.angleArmRight);
}

// 5. Titan Mech
function drawRobotTitan(ctx) {
    // Body - Bulky
    ctx.save();
    ctx.rotate(robot.angleBody);
    ctx.fillStyle = '#050510';
    ctx.strokeStyle = COLORS.primary;

    // Shoulders
    ctx.fillRect(-90, -20, 180, 60);
    ctx.strokeRect(-90, -20, 180, 60);
    // Torso
    ctx.fillRect(-50, 40, 100, 80);
    ctx.strokeRect(-50, 40, 100, 80);

    // Reactor Core
    ctx.beginPath();
    ctx.arc(0, 10, 20, 0, Math.PI * 2);
    ctx.fillStyle = robot.eyeColor;
    ctx.fill();

    ctx.restore();

    // Head - Small and embedded
    ctx.save();
    ctx.translate(0, -30);
    ctx.rotate(robot.angleHead * 0.5); // Stiff neck

    ctx.fillStyle = '#111';
    // Hexagon Head
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        ctx.lineTo(40 * Math.cos(angle), 40 * Math.sin(angle));
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyclops Eye mostly, but lets use drawEyes for expression compatibility
    // We will scale eyes down to fit
    ctx.save();
    ctx.scale(0.8, 0.8);
    drawEyes(ctx, 0, -10);
    ctx.restore();

    ctx.restore();

    // Arms - Big Guns/Shields
    drawArm(ctx, -100, 0, robot.angleArmLeft, 'titan');
    drawArm(ctx, 100, 0, robot.angleArmRight, 'titan');
}


// --- Component Helpers ---

function drawEyes(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowBlur = 30;
    ctx.fillStyle = robot.eyeColor;

    if (STATE.isDizzy) {
        drawSpiralEye(ctx, -25 + robot.eyeOffsetX, 0 + robot.eyeOffsetY);
        drawSpiralEye(ctx, 25 + robot.eyeOffsetX, 0 + robot.eyeOffsetY);
    } else if (robot.tempEyeStyle === 'DEAD') {
        // Draw X Eyes
        ctx.strokeStyle = robot.eyeColor;
        ctx.lineWidth = 3;

        // Left X
        ctx.save();
        ctx.translate(-25 + robot.eyeOffsetX, 0 + robot.eyeOffsetY);
        ctx.moveTo(-8, -8); ctx.lineTo(8, 8);
        ctx.moveTo(8, -8); ctx.lineTo(-8, 8);
        ctx.stroke();
        ctx.restore();

        // Right X
        ctx.save();
        ctx.translate(25 + robot.eyeOffsetX, 0 + robot.eyeOffsetY);
        ctx.moveTo(-8, -8); ctx.lineTo(8, 8);
        ctx.moveTo(8, -8); ctx.lineTo(-8, 8);
        ctx.stroke();
        ctx.restore();
    } else {
        let eyeH = 15 * robot.eyeOpenness;
        // Left Eye
        ctx.save();
        ctx.translate(-25 + robot.eyeOffsetX, 0 + robot.eyeOffsetY);
        if (STATE.mood === 'ANGRY') ctx.rotate(0.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Right Eye
        ctx.save();
        ctx.translate(25 + robot.eyeOffsetX, 0 + robot.eyeOffsetY);
        if (STATE.mood === 'ANGRY') ctx.rotate(-0.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

function drawMouth(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = robot.eyeColor;
    let smileOffset = 10 * robot.mouthSmile;
    ctx.moveTo(-15, 0 - smileOffset / 2);
    ctx.quadraticCurveTo(0, 0 + smileOffset, 15, 0 - smileOffset / 2);
    ctx.stroke();
    ctx.restore();
}

function drawSleepZzz() {
    ctx.save();
    ctx.translate(robot.x + 30, robot.y - 80);
    ctx.fillStyle = COLORS.primary;
    ctx.font = "bold 30px 'Orbitron'";
    const time = Date.now() / 1000;
    ctx.globalAlpha = (Math.sin(time * 2) + 1) / 2;
    ctx.fillText("Z", 0, -Math.sin(time * 2) * 10);
    ctx.globalAlpha = (Math.sin(time * 2 - 1) + 1) / 2;
    ctx.font = "bold 20px 'Orbitron'";
    ctx.fillText("z", 20, -20 - Math.sin(time * 2 - 1) * 10);
    ctx.font = "bold 15px 'Orbitron'";
    ctx.globalAlpha = (Math.sin(time * 2 - 2) + 1) / 2;
    ctx.fillText("z", 35, -35 - Math.sin(time * 2 - 2) * 10);
    ctx.restore();
}

function drawSpiralEye(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    let time = Date.now() / 200;
    ctx.rotate(time);
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = robot.eyeColor;
    for (let i = 0; i < 40; i++) {
        let angle = 0.5 * i;
        let r = 0.4 * i;
        ctx.lineTo(r * Math.cos(angle), r * Math.sin(angle));
    }
    ctx.stroke();
    ctx.restore();
}

function drawArm(ctx, offsetX, offsetY, angle, type = 'normal') {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.rotate(angle + Math.sin(Date.now() / 500) * 0.1);
    ctx.fillStyle = '#1a1a2e';
    ctx.strokeStyle = COLORS.primary;

    if (type === 'normal') {
        roundRect(ctx, -15, 0, 30, 80, 10);
        ctx.fill();
        ctx.stroke();
    } else if (type === 'clamp') {
        // Thin arm with pincers
        ctx.fillRect(-5, 0, 10, 60);
        ctx.strokeRect(-5, 0, 10, 60);
        // Claw
        ctx.beginPath();
        ctx.arc(0, 70, 15, Math.PI, 0); // half circle facing down
        ctx.stroke();
    } else if (type === 'float') {
        // Disconnected
        ctx.translate(0, 10);
        ctx.beginPath();
        ctx.arc(0, 40, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (type === 'titan') {
        // Heavy Arm
        ctx.fillRect(-20, 0, 40, 90);
        ctx.strokeRect(-20, 0, 40, 90);
        // Fist
        ctx.strokeRect(-25, 90, 50, 30);
    }

    ctx.restore();
}

// Utility for Rounded Rect
function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

// --- Interaction Logic ---

function onMouseMove(event) {
    // if (STATE.isSleeping) wakeUp(); // User requested to stop tracking/waking on mouse
    if (STATE.isSleeping) return; // Ignore mouse if sleeping

    STATE.lastInteraction = Date.now();
    STATE.mouse.x = event.clientX;
    STATE.mouse.y = event.clientY;

    // Calculate Speed
    const dx = event.clientX - STATE.lastCursorPos.x;
    const dy = event.clientY - STATE.lastCursorPos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Smoothing Speed (kept for internal state if needed later, but removed alert logic)
    STATE.cursorSpeed = STATE.cursorSpeed * 0.9 + dist * 0.1;
    STATE.lastCursorPos.x = event.clientX;
    STATE.lastCursorPos.y = event.clientY;

    // Removed ALERT on fast cursor movement as per request
}

function onChatKeyDown(event) {
    // Only trigger on Enter key within the input field
    event.stopPropagation(); // Stop bubbling just in case

    if (event.key === 'Enter') {
        const text = userInput.value.trim();
        if (text) {
            addMessage('user', text);
            userInput.value = '';
            processInput(text);

            // Interaction wake up
            if (STATE.isSleeping) wakeUp();
            STATE.lastInteraction = Date.now();
        }
    }
}

function onDocumentClick(event) {
    if (STATE.isHandsUpMode) {
        handleShooting(event);
        return;
    }

    // Wake up on any click if sleeping (and not in serious mode)
    if (STATE.isSleeping && !STATE.isSeriousMode) {
        wakeUp();
    }
    STATE.lastInteraction = Date.now();
}

function processInput(text) {
    if (text.startsWith('!')) {
        handleCommand(text);
        return;
    }

    // Check for local hardcoded responses first
    const lower = text.toLowerCase();

    if (lower.includes('hello') || lower === 'hi') {
        setTimeout(() => { addMessage('robot', "Hi there! 👋"); performTrick('wave'); }, 600);
        return;
    }

    if (lower.includes('who are you')) {
        setTimeout(() => { addMessage('robot', "I'm your 2D Canvas Bot! 🤖"); }, 600);
        return;
    }

    if (lower.includes('cute') || lower.includes('cool')) {
        setTimeout(() => { addMessage('robot', "Aww, thanks! 😊"); performTrick('smile'); }, 600);
        return;
    }

    // Weather Check
    if (lower.includes('weather')) {
        setTimeout(() => {
            addMessage('robot', "Checking atmospheric sensors... ☁️");
            fetchWeather(text);
        }, 500);
        return;
    }

    // Fallback to Knowledge Base (Wiki/Google)
    setTimeout(() => {
        addMessage('robot', "Accessing global knowledge database... 🌐");
        searchKnowledgeBase(text);
    }, 500);
}

async function fetchWeather(query) {
    // Extract city if possible, extremely basic logic
    // "weather in London" -> "London"
    let city = query.toLowerCase().replace('weather', '').replace(' in ', '').trim();
    if (!city) city = 'New York'; // Default if just "weather"

    try {
        const response = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=%C+%t+%w`);
        if (response.ok) {
            const data = await response.text();
            addMessage('robot', `Weather for ${city}: ${data}`);
        } else {
            addMessage('robot', "I couldn't access the weather satellite.");
        }
    } catch (e) {
        addMessage('robot', "Atmospheric interference. Try again later.");
    }
}

async function searchKnowledgeBase(query) {
    try {
        // 1. Try OpenSearch to get the best matching page title
        const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=1&namespace=0&format=json&origin=*`;
        const searchResp = await fetch(searchUrl);
        const searchData = await searchResp.json();

        // searchData format: [query, [titles], [descriptions], [links]]
        const bestTitle = searchData[1][0];

        if (bestTitle) {
            // 2. Fetch Summary for that title
            const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(bestTitle)}`;
            const summaryResp = await fetch(summaryUrl);

            if (summaryResp.ok) {
                const data = await summaryResp.json();
                if (data.extract) {
                    // Limit length
                    const snippet = data.extract.length > 300 ? data.extract.substring(0, 300) + '...' : data.extract;
                    addMessage('robot', snippet);
                    addMessage('robot', `<a href="${data.content_urls.desktop.page}" target="_blank" style="color: var(--accent-color);">Read absolute source</a>`);
                    return;
                }
            }
        }

        // If 404 or no extract, fallback
        fallbackToGoogle(query);
    } catch (e) {
        fallbackToGoogle(query);
    }
}

function fallbackToGoogle(query) {
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    addMessage('robot', "I couldn't find a direct answer in my local database.");
    addMessage('robot', `<a href="${url}" target="_blank" style="color: var(--accent-color); text-decoration: underline;">Search Google for "${query}"</a>`);
}

function handleCommand(cmd) {
    const command = cmd.toLowerCase().replace('!', '');
    switch (command) {
        case 'tricks':
        case 'tasks':
            toggleTricksMenu();
            addMessage('robot', "Menu opened.");
            break;
        case 'wave': performTrick('wave'); break;
        case 'spin': performTrick('spin'); break;
        case 'smile': performTrick('smile'); break;
        case 'glow': performTrick('glow'); break;
        case 'dance': performTrick('dance'); break;
        case 'sleep': goToSleep(); break;
        case 'wakeup': wakeUp(); break;
        case 'selfdestruct': performEasterEgg('selfdestruct'); break;
        case 'godmode': performEasterEgg('godmode'); break;

        case 'developer': performEasterEgg('developer'); break;
        case 'birthday': performEasterEgg('birthday'); break;
        case 'break': performEasterEgg('break'); break;
        case 'break': performEasterEgg('break'); break;
        case 'joke': performTrick('joke'); break;
        case 'handsup': performEasterEgg('handsup'); break;
        case 'help': showHelp(); break;
    }
}

// --- Animation Loop ---

function animate() {
    requestAnimationFrame(animate);

    // Update Particles
    particles.forEach(p => p.update());

    if (!STATE.isSleeping && !STATE.isPerformingTrick && !STATE.isDizzy && !STATE.isSeriousMode) {
        // Calculate Mouse Rotation for Dizziness
        const dx = STATE.mouse.x - robot.x;
        const dy = STATE.mouse.y - robot.y;
        const angle = Math.atan2(dy, dx);

        let diff = angle - STATE.lastMouseAngle;
        // Normalize diff to -PI to PI
        if (diff > Math.PI) diff -= Math.PI * 2;
        if (diff < -Math.PI) diff += Math.PI * 2;

        STATE.lastMouseAngle = angle;

        // Accumulate rotation if moving reasonably fast
        if (Math.abs(diff) > 0.1 && Math.abs(diff) < 1.0) {
            STATE.rotationAccumulator += diff;
        } else {
            // Decay
            STATE.rotationAccumulator *= 0.96;
        }

        // Trigger Dizzy Check (Total of ~1.3 full spins = 8)
        if (!STATE.isDizzy && Math.abs(STATE.rotationAccumulator) > 8) {
            triggerDizzy();
        }
    }

    if (!STATE.isSleeping && !STATE.isPerformingTrick && !STATE.isDizzy && !STATE.isSeriousMode) {

        let targetHead = 0;
        let targetEyeX = 0;
        let targetEyeY = 0;

        if (!STATE.isHoveringMenu) {
            // Look At Cursor
            const dx = STATE.mouse.x - robot.x;
            const dy = STATE.mouse.y - robot.y;

            // Head rotation limits
            targetHead = Math.max(Math.min(dx * 0.001, 0.5), -0.5);

            // Eye Offset (Local to head)
            targetEyeX = Math.max(Math.min(dx * 0.02, 10), -10);
            targetEyeY = Math.max(Math.min(dy * 0.02, 10), -10);
        }

        // Apply smoothing to targets (whether cursor or 0 for menu hover)
        robot.angleHead += (targetHead - robot.angleHead) * 0.1;
        robot.eyeOffsetX += (targetEyeX - robot.eyeOffsetX) * 0.2;
        robot.eyeOffsetY += (targetEyeY - robot.eyeOffsetY) * 0.2;
    }

    draw();
}

// --- Tricks & Effects ---

function performTrick(name) {
    // 0. Serious Mode Check
    if (STATE.isSeriousMode && name !== 'wakeup') {
        addMessage('robot', "Not in a mood! 😠");
        return;
    }

    // 1. Sleep Check - Do nothing if sleeping
    if (STATE.isSleeping) {
        addMessage('robot', "Zzz...");
        return;
    }

    // 2. Override: Stop all current animations and reset state
    resetRobotState();

    STATE.isPerformingTrick = true;
    const trickComplete = () => { STATE.isPerformingTrick = false; };

    if (name === 'wave') {
        // Wave Right Arm
        gsap.to(robot, {
            angleArmRight: -2.5,
            duration: 0.3,
            yoyo: true,
            repeat: 5,
            ease: "sine.inOut",
            onComplete: trickComplete
        });
        addMessage('robot', "Hello! 👋");
    } else if (name === 'spin') {
        gsap.to(robot, {
            angleHead: Math.PI * 2,
            duration: 1,
            ease: "back.out(1.5)",
            onComplete: () => {
                robot.angleHead = 0;
                trickComplete();
            }
        });
        addMessage('robot', "Spinning!");
    } else if (name === 'smile') {
        // Just expression
        gsap.to(robot, {
            eyeOpenness: 0.5,
            mouthSmile: 1,
            duration: 0.5,
            yoyo: true,
            repeat: 1,
            onComplete: trickComplete
        });
        addMessage('robot', "Smiling! 😊");
    } else if (name === 'glow') {
        // Pulse the shadowBlur instead of scale
        // Duration logic: 0.4s * 4 repeats = 1.6s total
        gsap.to(robot, {
            glowIntensity: 60,
            duration: 0.4,
            yoyo: true,
            repeat: 3,
            onComplete: trickComplete
        });
        addMessage('robot', "Power up! ⚡");
    } else if (name === 'dance') {
        // Arms up, waving, smiling
        gsap.to(robot, {
            angleArmLeft: -2.5,
            angleArmRight: 2.5,
            mouthSmile: 1,
            duration: 0.3
        });

        // Wave hands while up
        // Duration logic: 0.3s setup + (0.2s * 6 repeats = 1.2s) = 1.5s total
        gsap.to(robot, {
            angleArmLeft: -2.0,
            angleArmRight: 2.0,
            duration: 0.2,
            yoyo: true,
            repeat: 5,
            delay: 0.3,
            onComplete: () => {
                // Reset handled by next trick or natural decay if we added it,
                // but here we just return to state.
                // Since we auto-reset at start of trick, we might strictly want to reset after dance:
                resetRobotState(true); // Soft reset
                trickComplete();
            }
        });
        addMessage('robot', "Party time! 🙌");
    } else if (name === 'joke') {
        // --- JOKE SEQUENCE ---
        const jokes = [
            "Why did the computer get cold? Because it forgot to close its Windows 😄",
            "I tried to be human once… too many emotions, not enough RAM 🤖",
            "Why don’t robots panic? We always keep our cool… literally.",
            "Why did the developer go broke? Because he used up all his cache.",
            "What is a robot’s favorite type of music? Heavy metal!",
            "Why was the robot so tired? It had a hard drive.",
            "How do robots eat guacamole? With microchips.",
            "What do you call a pirate droid? Argh2-D2."
        ];

        // Pick new random joke
        let index;
        do {
            index = Math.floor(Math.random() * jokes.length);
        } while (index === STATE.lastJokeIndex && jokes.length > 1);
        STATE.lastJokeIndex = index;

        const joke = jokes[index];

        addMessage('robot', "Okay okay… here’s one 😄");

        // 1. Setup Animation (Lean Forward + Wink)
        // Lean forward -> Scale up slightly and move down
        gsap.to(robot, {
            scale: 1.1,
            y: robot.baseY + 10,
            angleHead: 0.1,
            duration: 0.5
        });

        // Wink (Close one eye)
        // We can't legally wink with current drawEyes state sharing ONE eyeOpenness.
        // HACK: We can simulate a wink by quickly checking in drawEyes if we are performing 'joke'?
        // OR better: we add specific eye state props to robot object if we really want to.
        // Let's stick to the request: "One eye blink or playful wink".
        // Since we can't easily wink without changing state structure, let's do a mischievous squint/blink.
        gsap.to(robot, {
            eyeOpenness: 0.2,
            duration: 0.2,
            yoyo: true,
            repeat: 3
        });

        // Smart wait for punchline
        setTimeout(() => {
            addMessage('robot', joke);

            // 2. Punchline Reaction (Laugh/Bounce)
            gsap.to(robot, {
                y: robot.baseY - 10,
                scale: 1,
                rotation: 0,
                duration: 0.2,
                yoyo: true,
                repeat: 3,
                ease: "bounce.out"
            });

            gsap.to(robot, {
                mouthSmile: 1,
                alphaHead: -0.1, // Head tilt back
                duration: 0.5
            });

            setTimeout(() => {
                addMessage('robot', "Hehe 😌 I’ll be here all week.");

                // Reset
                setTimeout(() => {
                    trickComplete();
                    resetRobotState();
                }, 1500);
            }, 1500);

        }, 1200);
    }
}

function performEasterEgg(name) {
    if (STATE.isSleeping) wakeUp();
    resetRobotState();
    STATE.isPerformingTrick = true;

    const overlayLayer = document.getElementById('overlay-layer');

    if (name === 'selfdestruct') {
        const flash = document.createElement('div');
        flash.className = 'red-flash-overlay';
        overlayLayer.appendChild(flash);

        addMessage('robot', "⚠️ CRITICAL ERROR ⚠️");
        addMessage('robot', "SELF-DESTRUCT SEQUENCE INITIATED...");

        // Violent Shake
        gsap.to(robot, {
            x: "+=5",
            y: "+=5",
            angleBody: 0.1,
            duration: 0.05,
            yoyo: true,
            repeat: 50 // roughly 2.5 seconds
        });

        // Countdown
        setTimeout(() => addMessage('robot', "3..."), 1000);
        setTimeout(() => addMessage('robot', "2..."), 2000);

        // Cancel
        setTimeout(() => {
            if (overlayLayer.contains(flash)) overlayLayer.removeChild(flash);
            gsap.killTweensOf(robot);

            // Reset position explicitly in case it stopped off-center
            robot.x = width / 2;
            robot.y = robot.baseY;
            robot.angleBody = 0;

            addMessage('robot', "Self-destruct cancelled. I got scared 😅");

            // Nervous Head Shake
            gsap.to(robot, {
                angleHead: 0.3,
                duration: 0.1,
                yoyo: true,
                repeat: 5,
                onComplete: () => {
                    STATE.isPerformingTrick = false;
                    resetRobotState();
                }
            });
        }, 3000);
    } else if (name === 'godmode') {
        const hologram = document.createElement('div');
        hologram.className = 'hologram-scan-overlay';
        overlayLayer.appendChild(hologram);

        addMessage('robot', "LIMITERS RELEASED.");
        addMessage('robot', "ENTERING GOD MODE...");

        // Hologram Scan Animation
        gsap.to(hologram, { opacity: 1, duration: 0.5, yoyo: true, repeat: 3 });

        // Power Up
        const originalEyeColor = robot.eyeColor; // Store current color

        gsap.to(robot, {
            glowIntensity: 100,
            scale: 1.1,
            y: robot.baseY - 50,
            duration: 2,
            ease: "power2.inOut"
        });

        // Flicker eyes
        const flicker = setInterval(() => {
            robot.eyeColor = Math.random() > 0.5 ? '#ffffff' : '#00f3ff';
        }, 100);

        setTimeout(() => {
            clearInterval(flicker);
            robot.eyeColor = originalEyeColor;

            if (overlayLayer.contains(hologram)) overlayLayer.removeChild(hologram);

            addMessage('robot', "God mode activated... just kidding. I'm still cute 🤖✨");

            // Shrug
            gsap.to(robot, {
                scale: 1,
                y: robot.baseY,
                glowIntensity: 20,
                angleArmLeft: -2.5,
                angleArmRight: 2.5,
                angleHead: 0.2,
                duration: 0.5,
                onComplete: () => {
                    setTimeout(() => {
                        STATE.isPerformingTrick = false;
                        resetRobotState();
                    }, 1500);
                }
            });

        }, 4000);
    } else if (name === 'developer') {
        const debug = document.createElement('div');
        debug.className = 'debug-overlay';
        debug.innerHTML = `
> SYSTEM_ACCESS_GRANTED
> CONNECTING_TO_DEV_CONSOLE...
> [LOG] USER_DETECTED: DEVELOPER_CLASS
> [LOG] OVERRIDE: AUTHORIZED
> LOADING_SECRETS...
> ERROR: COFFEE_NOT_FOUND
        `;
        overlayLayer.appendChild(debug);

        addMessage('robot', "Ah... a developer. I was wondering when you'd show up 👀");

        // Lean in
        gsap.to(robot, {
            scale: 1.5,
            y: robot.baseY + 50,
            angleHead: 0.1,
            duration: 1,
            ease: "power2.out"
        });

        // Show Debug Overlay
        gsap.to(debug, { opacity: 1, duration: 0.5 });

        setTimeout(() => {
            gsap.to(debug, {
                opacity: 0, duration: 0.5, onComplete: () => {
                    if (overlayLayer.contains(debug)) overlayLayer.removeChild(debug);
                }
            });

            addMessage('robot', "Just checking your code. It looks... acceptable. 😉");

            // Reset
            gsap.to(robot, {
                scale: 1,
                y: robot.baseY,
                angleHead: 0,
                duration: 0.8,
                onComplete: () => {
                    STATE.isPerformingTrick = false;
                    resetRobotState();
                }
            });
        }, 4000);
    } else if (name === 'birthday') {
        // --- BIRTHDAY SEQUENCE ---
        addMessage('robot', "WAIT—IS IT YOUR BIRTHDAY?! 🎉🤖");

        // 1. Excited Jump
        gsap.to(robot, {
            y: robot.baseY - 40,
            duration: 0.2,
            yoyo: true,
            repeat: 5,
            ease: "power1.out"
        });

        // Eyes Happy
        gsap.to(robot, {
            eyeOpenness: 0.5,
            mouthSmile: 1,
            glowIntensity: 50,
            duration: 0.5
        });

        // 2. Confetti Explosion (DOM)
        for (let i = 0; i < 30; i++) {
            createConfetti();
        }

        setTimeout(() => {
            addMessage('robot', "Happy Birthday!!! I even baked this cake myself… digitally 😌");

            // 3. Show Cake
            const cake = document.createElement('div');
            cake.className = 'hologram-cake';
            overlayLayer.appendChild(cake);

            gsap.to(cake, { opacity: 1, bottom: "20%", duration: 1, ease: "elastic.out(1, 0.5)" });

            // 4. Robot Moves to Cake
            gsap.to(robot, {
                x: width / 2 + 80, // Move slightly right of cake
                y: robot.baseY + 20,
                duration: 1
            });

            // Arms ready
            gsap.to(robot, {
                angleArmLeft: -1.5, // Reach out
                angleArmRight: 1.5,
                duration: 1,
                delay: 0.5
            });

            // 5. Eat Cake Sequence
            setTimeout(() => {
                // Cut
                gsap.to(robot, { angleArmLeft: -1.0, duration: 0.2, yoyo: true, repeat: 1 });

                setTimeout(() => {
                    addMessage('robot', "Sorry… I can’t feed you through the screen 😅");

                    // Robot eats
                    gsap.to(robot, { angleArmLeft: -2.5, duration: 0.5 }); // Hand to mouth

                    // Chewing
                    gsap.to(robot, {
                        scale: 1.05,
                        duration: 0.1,
                        yoyo: true,
                        repeat: 5,
                        delay: 0.5
                    });

                    addMessage('robot', "But I CAN eat it myself 😋");

                    // Cleanup
                    setTimeout(() => {
                        gsap.to(cake, {
                            opacity: 0, scale: 0, duration: 0.5, onComplete: () => {
                                if (overlayLayer.contains(cake)) overlayLayer.removeChild(cake);
                            }
                        });

                        STATE.isPerformingTrick = false;
                        resetRobotState();
                    }, 2000);

                }, 1500);

            }, 2000);

        }, 1500);

    } else if (name === 'break') {
        // --- BREAK SEQUENCE (Cooldown Check) ---
        const now = Date.now();
        if (now - STATE.lastEasterEgg < 30000) { // 30s cooldown
            addMessage('robot', "I'm still recovering from the last tantrum... give me a minute. 😤");
            STATE.isPerformingTrick = false;
            return;
        }
        STATE.lastEasterEgg = now;

        // 1. Anger Phase
        STATE.isSeriousMode = true; // Temporary visual override
        setMood('ANGRY');

        gsap.to(robot, {
            angleArmLeft: -2.5, // Raised fists
            angleArmRight: 2.5,
            y: robot.baseY + 10,
            duration: 0.2
        });

        // 2. Hammer Time
        const hammer = document.createElement('div');
        hammer.className = 'pixel-hammer';
        overlayLayer.appendChild(hammer);

        // Position Hammer relative to robot hand (approx)
        hammer.style.left = (width / 2 - 60) + 'px';
        hammer.style.top = (height / 2 - 50) + 'px';
        gsap.set(hammer, { opacity: 1, rotation: -45 });

        setTimeout(() => {
            addMessage('robot', "ENOUGH. I NEED A BREAK 😠🔨");

            // 3. Smash Animation
            const tl = gsap.timeline();

            // Raise
            tl.to(hammer, { rotation: 45, duration: 0.3, ease: "back.in(2)" });
            // SMASH
            tl.to(hammer, {
                rotation: -90,
                x: -50,
                y: 100,
                duration: 0.1,
                ease: "power4.in",
                onComplete: () => {
                    // SCREEN SHAKE
                    gsap.to("body", { x: 10, y: 10, duration: 0.05, yoyo: true, repeat: 5, clearProps: "all" });

                    // BREAK ELEMENTS
                    smashElement('#chat-container');
                    smashElement('#tricks-menu');
                    smashElement('#header-controls');
                }
            });

            // 4. Recovery
            setTimeout(() => {
                // Remove Hammer
                gsap.to(hammer, { opacity: 0, duration: 0.5, onComplete: () => overlayLayer.removeChild(hammer) });

                // Calm down
                STATE.isSeriousMode = false;
                setMood('NEUTRAL');
                addMessage('robot', "Okay… I may have overreacted 😅 All fixed.");

                // Restore Elements
                restoreElement('#chat-container');
                restoreElement('#tricks-menu');
                restoreElement('#header-controls');

                STATE.isPerformingTrick = false;
                resetRobotState();

            }, 4000);

        }, 800);
    } else if (name === 'handsup') {
        // --- HANDS UP MODE ---
        if (STATE.isHandsUpMode) return;

        STATE.isHandsUpMode = true;
        STATE.isPerformingTrick = true; // Block other stuff

        addMessage('robot', "WAIT—WAIT—DON’T SHOOT 😨🤖");

        // 1. Freeze & Hands Up
        gsap.killTweensOf(robot); // Stop floating/breathing

        gsap.to(robot, {
            angleArmLeft: -Math.PI / 1.5, // Hands WAY up
            angleArmRight: Math.PI / 1.5,
            angleHead: 0,
            angleBody: 0,
            y: robot.baseY,
            scale: 1,
            eyeOpenness: 1.2, // Wide eyes
            mouthSmile: 0, // Flat mouth
            duration: 0.3
        });

        // 2. Shiver Animation
        gsap.to(robot, {
            x: "+=2",
            y: "+=2",
            duration: 0.05,
            yoyo: true,
            repeat: -1 // Infinite shiver until shot or cancelled
        });

        // Change cursor to target
        document.body.style.cursor = "crosshair";
    }
}

function handleShooting(event) {
    const rect = canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    // Simple Hit Detection: Distance from robot center
    const dx = mouseX - robot.x;
    const dy = mouseY - robot.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Create Bullet Visual
    createEnergyBullet(event.clientX, event.clientY);

    // HIT!
    if (dist < 80) {
        playerShotRobot();
    } else {
        // MISS!
        playerMissedRobot();
    }
}

function createEnergyBullet(x, y) {
    const bullet = document.createElement('div');
    bullet.className = 'energy-bullet';
    bullet.style.left = x + 'px';
    bullet.style.top = y + 'px';
    document.body.appendChild(bullet);

    // Animate puff
    gsap.to(bullet, {
        scale: 2,
        opacity: 0,
        duration: 0.3,
        onComplete: () => { if (document.body.contains(bullet)) document.body.removeChild(bullet); }
    });
}

function playerShotRobot() {
    STATE.isHandsUpMode = false; // Disable mode immediately so no more shooting
    document.body.style.cursor = "default";

    // Kill shiver
    gsap.killTweensOf(robot);

    // Death Animation
    robot.tempEyeStyle = 'DEAD';

    // 2. Collapse
    gsap.to(robot, {
        rotation: Math.PI / 2, // Rotate 90 deg
        y: robot.baseY + 150,
        angleArmLeft: -Math.PI, // Limp
        angleArmRight: Math.PI,
        duration: 0.5,
        ease: "bounce.out"
    });

    addMessage('robot', "SYSTEM_FAILURE... 💀");

    // 3. Revive after 5s
    setTimeout(() => {
        // Reboot
        robot.tempEyeStyle = null; // Reset eyes

        gsap.to(robot, {
            rotation: 0,
            y: robot.baseY,
            angleArmLeft: 0.2,
            angleArmRight: -0.2,
            duration: 1,
            ease: "power2.out"
        });

        addMessage('robot', "I… I really didn’t think you’d shoot me 😔");

        STATE.isPerformingTrick = false;
        resetRobotState();

    }, 5000);
}

function playerMissedRobot() {
    STATE.isHandsUpMode = false;
    document.body.style.cursor = "default";
    gsap.killTweensOf(robot); // Stop shiver

    addMessage('robot', "Haha 😄 Missed shot!");

    // Laugh/Mock
    gsap.to(robot, {
        y: robot.baseY - 10,
        duration: 0.2,
        yoyo: true,
        repeat: 3,
        ease: "sine.inOut"
    });

    // Reset
    setTimeout(() => {
        STATE.isPerformingTrick = false;
        resetRobotState();
    }, 1000);
}

// Helpers for Break Effects
function smashElement(selector) {
    const el = document.querySelector(selector);
    if (el) {
        gsap.to(el, {
            rotation: (Math.random() - 0.5) * 40,
            y: 500 + Math.random() * 200,
            opacity: 0,
            duration: 0.8,
            ease: "bounce.out"
        });
    }
}

function restoreElement(selector) {
    const el = document.querySelector(selector);
    if (el) {
        gsap.to(el, {
            rotation: 0,
            y: 0,
            x: 0,
            opacity: 1,
            duration: 0.8,
            ease: "power2.out",
            clearProps: "transform" // Critical to remove inline styles for future interactions
        });
    }
}

function createConfetti() {
    const c = document.createElement('div');
    c.style.position = 'absolute';
    c.style.width = '10px';
    c.style.height = '10px';
    c.style.backgroundColor = Math.random() > 0.5 ? '#ff00ff' : '#00f3ff';
    c.style.left = (width / 2 + (Math.random() - 0.5) * 200) + 'px';
    c.style.top = (height / 2 - 100) + 'px';
    c.style.borderRadius = '50%';
    c.style.zIndex = '99';
    document.body.appendChild(c);

    gsap.to(c, {
        y: height,
        x: "+=" + (Math.random() - 0.5) * 100,
        rotation: 360,
        duration: 2 + Math.random(),
        ease: "power1.out",
        onComplete: () => { if (document.body.contains(c)) document.body.removeChild(c); }
    });
}

function resetRobotState(soft = false) {
    if (!soft) {
        gsap.killTweensOf(robot);
        STATE.isPerformingTrick = false; // Force reset if interrupting
    }

    // Tween to Neutral
    gsap.to(robot, {
        x: width / 2,
        y: robot.baseY, // Ensure Y is reset
        angleBody: 0,
        angleHead: 0,
        angleArmLeft: 0.2,
        angleArmRight: -0.2,
        mouthSmile: 0,
        eyeOpenness: 1,
        scale: 1,
        glowIntensity: 20,
        eyeColor: COLORS.primary,
        duration: 0.8, // Smooth reset
        ease: "power2.out",
        onComplete: () => {
            // Restart floating only if not soft reset
            if (!soft) startFloating();
        }
    });

    // Reset colors
    robot.eyeColor = COLORS.primary;
}


function triggerDizzy() {
    STATE.isDizzy = true;
    STATE.rotationAccumulator = 0;
    addMessage('robot', "Whoa... too fast... 😵");

    // Wobble Animation
    resetRobotState(true);
    gsap.to(robot, { angleHead: 0.5, duration: 0.2, yoyo: true, repeat: 9 });

    // Auto-recover after 5 seconds
    setTimeout(() => {
        STATE.isDizzy = false;
        robot.angleHead = 0;
        addMessage('robot', "I'm okay now.");
    }, 5000);
}

function toggleSeriousMode() {
    STATE.isSeriousMode = !STATE.isSeriousMode;
    const btn = document.getElementById('serious-toggle');

    if (STATE.isSeriousMode) {
        // Force Wakeup if sleeping
        if (STATE.isSleeping) wakeUp();

        // Stop any current trick immediately
        gsap.killTweensOf(robot);
        STATE.isPerformingTrick = false;

        setMood('ANGRY');
        btn.classList.add('active');
        btn.innerText = "SERIOUS ON";
        addMessage('robot', "I am not playing games anymore. 🛑");

        // Reset position to center/neutral and LOOK STRAIGHT
        gsap.to(robot, {
            angleHead: 0,
            angleBody: 0,
            angleArmLeft: 0.2,
            angleArmRight: -0.2,
            eyeOffsetX: 0,
            eyeOffsetY: 0,
            mouthSmile: 0,
            eyeOpenness: 1, // Squinting handled by draw logic or we can lower this
            duration: 0.5
        });
    } else {
        setMood('NEUTRAL');
        btn.classList.remove('active');
        btn.innerText = "SERIOUS OFF";
        addMessage('robot', "Standing down.");

        startFloating(); // Resume floating
    }
}

function wakeUp() {
    STATE.isSleeping = false;
    setMood('NEUTRAL');
    gsap.to(robot, { eyeOpenness: 1, duration: 0.5 });
    gsap.to(robot, { angleHead: 0, duration: 0.5 });
    addMessage('robot', "I'm awake!");

    // Restart floating
    startFloating();

    // Toggle Button back to Sleep
    const btn = document.querySelector('.trick-btn[data-cmd="wakeup"]');
    if (btn) {
        btn.dataset.cmd = 'sleep';
        btn.innerText = 'Sleep';
    }
}

function goToSleep() {
    if (STATE.isSeriousMode) return;
    console.log('goToSleep called, setting STATE.isSleeping = true');
    STATE.isSleeping = true;
    setMood('SLEEPY');

    // Stop floating animation
    gsap.killTweensOf(robot, "y");

    gsap.to(robot, { eyeOpenness: 0.1, duration: 1 });
    gsap.to(robot, { angleHead: 0.3, duration: 1 });
    addMessage('robot', "Goodnight... zzz");

    // Toggle Button to Wake Up
    const btn = document.querySelector('.trick-btn[data-cmd="sleep"]');
    console.log('Sleep button found:', btn);
    if (btn) {
        btn.dataset.cmd = 'wakeup';
        btn.innerText = 'Wake Up';
        console.log('Button updated to wakeup mode');
    }
}

function checkIdleState() {
    if (STATE.isSleeping || STATE.isSeriousMode) return;
    const idle = (Date.now() - STATE.lastInteraction) / 1000;

    if (idle > 20) goToSleep();
    else if (idle > 12 && idle < 13) {
        gsap.to(robot, { angleHead: 0.2, duration: 0.5, yoyo: true, repeat: 1 });
        addMessage('robot', "Still there? 👀", true);
    }
}

// --- Helpers ---

function addMessage(type, text) {
    const div = document.createElement('div');
    div.className = `message ${type}`;
    div.innerHTML = `<span class="sender">${type === 'robot' ? 'Bot' : 'You'}:</span> ${text}`;
    chatHistory.appendChild(div);
    chatHistory.scrollTop = chatHistory.scrollHeight;
}

function toggleTricksMenu() { tricksMenu.classList.toggle('hidden'); }
function setMood(m) {
    STATE.mood = m;
    uiMood.innerText = m;

    if (m === 'ANGRY') {
        uiMood.style.color = COLORS.alert;
        robot.eyeColor = COLORS.alert;
    } else if (m === 'ALERT') {
        uiMood.style.color = COLORS.alert;
        robot.eyeColor = COLORS.alert;
    } else if (m === 'NEUTRAL') {
        uiMood.style.color = COLORS.primary;
        robot.eyeColor = COLORS.primary;
    } else {
        uiMood.style.color = COLORS.accent;
    }
}
function onWindowResize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    robot.x = width / 2;
    robot.baseY = height / 2;
    // Re-init particles on resize to fill screen? Or just let them flow?
    // Let's just add more if screen gets bigger or trim? Simple for now.
}

// Theme Logic
function applyTheme(themeName) {
    const theme = THEMES[themeName] || THEMES.default;

    // Update CSS Variables
    document.documentElement.style.setProperty('--primary-color', theme.primary);
    document.documentElement.style.setProperty('--accent-color', theme.accent);
    document.documentElement.style.setProperty('--bg-dark', theme.bg);
    document.documentElement.style.setProperty('--glass-border', theme.glassBorder);

    // Update JS Globals
    COLORS.primary = theme.primary;
    COLORS.accent = theme.accent;
    COLORS.dark = theme.bg; // approximate

    // Update Robot
    if (!STATE.isSeriousMode) {
        // Only update eye color if not in serious mode (which forces red)
        robot.eyeColor = theme.primary;
        setMood(STATE.mood); // Re-apply mood color logic
    }

    // Force redraw of static elements if any (mostly handled by rAF loop using vars)
    // Update Particles color (new ones will spawn with new color, existing ones fade out)
    // To make it instant, we could iterate particles or just let them cycle.
    // Let's iterate for instant feedback:
    particles.forEach(p => {
        p.color = Math.random() > 0.5 ? COLORS.primary : COLORS.accent;
    });

    addMessage('robot', `Theme changed to ${themeName.toUpperCase()}.`);
}


function showHelp() {
    const helpText = `
    <strong>COMMAND PROTOCOLS:</strong><br>
    • !tricks / !tasks - Open Trick Menu<br>
    • !wave, !spin, !smile, !glow, !dance - Perform Tricks<br>
    • !sleep / !wakeup - Power State<br>
    <br>
    <strong>HIDDEN PROTOCOLS:</strong><br>
    • !selfdestruct - ⚠️<br>
    • !godmode - ✨<br>
    • !developer - 🔧<br>
    • !birthday - 🎉<br>
    • !break - 🔨<br>
    • !joke - 😄<br>
    • !handsup - 🔫<br>
    `;
    addMessage('robot', helpText);
}

// Start
init();
