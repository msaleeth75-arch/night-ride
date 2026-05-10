/**
 * Velocity Rush - Core Game Engine
 */

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.score = 0;
        this.coins = 0;
        this.distance = 0;
        this.isGameOver = false;
        this.isPaused = false;
        this.speed = 0;
        this.maxSpeed = 15;
        this.nitro = 100;
        this.isNitroActive = false;
        this.lastTime = 0;
        
        // Road settings
        this.roadWidth = 0;
        this.laneCount = 4;
        this.roadOffset = 0;
        this.traffic = [];
        this.collectibles = [];
        
        // Player properties
        this.player = {
            x: 0,
            y: 0,
            width: 50,
            height: 90,
            lane: 2,
            targetX: 0,
            angle: 0,
            color: '#ff0055',
            drift: 0,
            carIndex: 0
        };

        // Input state
        this.keys = {};
        this.setupEventListeners();
        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Car Designs
        this.carDesigns = [
            { id: 'apex', name: 'Apex Predator', color: '#ff0055', speed: 15, handling: 0.1, nitro: 100, price: 0 },
            { id: 'bmw', name: 'BMW M4 Drift', color: '#4285F4', speed: 17, handling: 0.14, nitro: 120, price: 500 },
            { id: 'ferrari', name: 'Ferrari F8', color: '#ff0000', speed: 22, handling: 0.12, nitro: 140, price: 1500 },
            { id: 'supra', name: 'Supra MK4', color: '#ffae00', speed: 19, handling: 0.18, nitro: 130, price: 2500 },
            { id: 'audi', name: 'Audi R8 Nitro', color: '#e0e0e0', speed: 20, handling: 0.15, nitro: 180, price: 4000 }
        ];

        this.loadUserData();
        this.initUI();
    }

    loadUserData() {
        const savedData = localStorage.getItem('velocity_rush_data');
        if (savedData) {
            const data = JSON.parse(savedData);
            this.userCoins = data.coins || 0;
            this.userDiamonds = data.diamonds || 0;
            this.highScore = data.highScore || 0;
            this.ownedCars = data.ownedCars || [0];
            this.currentCarIndex = data.currentCarIndex || 0;
        } else {
            this.userCoins = 0;
            this.userDiamonds = 0;
            this.highScore = 0;
            this.ownedCars = [0];
            this.currentCarIndex = 0;
        }
        this.updateMenuStats();
    }

    saveUserData() {
        const data = {
            coins: this.userCoins,
            diamonds: this.userDiamonds,
            highScore: this.highScore,
            ownedCars: this.ownedCars,
            currentCarIndex: this.currentCarIndex
        };
        localStorage.setItem('velocity_rush_data', JSON.stringify(data));
    }

    updateMenuStats() {
        document.getElementById('user-coins').innerText = this.userCoins;
        document.getElementById('user-diamonds').innerText = this.userDiamonds;
        document.getElementById('user-high-score').innerText = this.highScore;
        this.updateGaragePreview();
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.roadWidth = Math.min(this.canvas.width * 0.9, 450);
        this.player.width = this.roadWidth / this.laneCount * 0.6;
        this.player.height = this.player.width * 1.8;
        this.player.y = this.canvas.height - this.player.height - 100;
        this.resetPlayerPosition();
    }

    resetPlayerPosition() {
        this.player.lane = 2;
        this.player.x = (this.canvas.width / 2) - (this.player.width / 2);
        this.player.targetX = this.player.x;
    }

    setupEventListeners() {
        window.addEventListener('keydown', (e) => this.keys[e.code] = true);
        window.addEventListener('keyup', (e) => this.keys[e.code] = false);

        // UI Transitions
        document.getElementById('login-form').onsubmit = (e) => {
            e.preventDefault();
            this.showScreen('menu-screen');
        };

        document.getElementById('btn-play').onclick = () => this.startRace();
        document.getElementById('btn-garage').onclick = () => this.showScreen('garage-screen');
        document.getElementById('btn-leaderboard').onclick = () => this.showLeaderboard('local');
        
        // Leaderboard Tabs
        document.querySelectorAll('.tab').forEach(tab => {
            tab.onclick = () => {
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.showLeaderboard(tab.dataset.tab);
            };
        });
        
        document.querySelectorAll('.btn-back').forEach(btn => {
            btn.onclick = () => this.showScreen('menu-screen');
        });

        // Mobile controls
        const setupTouch = (id, key) => {
            const btn = document.getElementById(id);
            btn.addEventListener('touchstart', (e) => { e.preventDefault(); this.keys[key] = true; });
            btn.addEventListener('touchend', (e) => { e.preventDefault(); this.keys[key] = false; });
        };

        setupTouch('ctrl-left', 'ArrowLeft');
        setupTouch('ctrl-right', 'ArrowRight');
        setupTouch('ctrl-nitro', 'Space');
        setupTouch('ctrl-brake', 'ArrowDown');

        // Garage controls
        document.getElementById('prev-car').onclick = () => this.changeCar(-1);
        document.getElementById('next-car').onclick = () => this.changeCar(1);
        document.getElementById('btn-upgrade').onclick = () => this.buyCar();

        // Game Over controls
        document.getElementById('btn-restart').onclick = () => this.startRace();
        document.getElementById('btn-exit').onclick = () => this.showScreen('menu-screen');

        // New Menu Features
        document.getElementById('btn-multiplayer').onclick = () => {
            this.showPopup('MULTIPLAYER BETA', 'Searching for players globally... 🌍\nFull feature arriving in v2.0!');
        };
        document.getElementById('btn-season-pass').onclick = () => {
            this.showPopup('SEASON PASS EXCLUSIVE', 'Unlock legendary cars, neon trails, and unlimited nitro.\nRequires Premium Access! 💎');
        };
        document.getElementById('btn-daily-rewards').onclick = () => {
            const lastClaim = localStorage.getItem('velocity_rush_daily');
            const now = new Date().toDateString();
            
            if (lastClaim === now) {
                this.showPopup('COME BACK LATER', 'You have already claimed your reward for today! ⏳');
            } else {
                this.userCoins += 500;
                this.userDiamonds += 50;
                this.saveUserData();
                this.updateMenuStats();
                localStorage.setItem('velocity_rush_daily', now);
                this.showPopup('REWARD CLAIMED!', 'You received:\n🪙 500 Coins\n💎 50 Diamonds\n\nCome back tomorrow for more!');
            }
        };

        // Popup close
        document.getElementById('btn-close-popup').onclick = () => {
            document.getElementById('generic-popup').classList.add('hidden');
        };
    }

    showPopup(title, message) {
        document.getElementById('popup-title').innerText = title;
        document.getElementById('popup-message').innerText = message;
        document.getElementById('generic-popup').classList.remove('hidden');
    }

    showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(id).classList.add('active');
        if (id === 'garage-screen') this.updateGaragePreview();
    }

    initUI() {
        this.updateGaragePreview();
    }

    changeCar(dir) {
        this.currentCarIndex = (this.currentCarIndex + dir + this.carDesigns.length) % this.carDesigns.length;
        this.updateGaragePreview();
    }

    updateGaragePreview() {
        const car = this.carDesigns[this.currentCarIndex];
        document.getElementById('car-name').innerText = car.name;
        document.getElementById('stat-speed').style.width = (car.speed / 25 * 100) + '%';
        document.getElementById('stat-handling').style.width = (car.handling * 800) + '%';
        document.getElementById('stat-nitro').style.width = (car.nitro / 200 * 100) + '%';

        const btnUpgrade = document.getElementById('btn-upgrade');
        if (this.ownedCars.includes(this.currentCarIndex)) {
            btnUpgrade.innerText = 'SELECT CAR';
            btnUpgrade.classList.add('owned');
        } else {
            btnUpgrade.innerText = `UNLOCK (🪙 ${car.price})`;
            btnUpgrade.classList.remove('owned');
        }

        // Draw car SVG
        document.getElementById('car-preview').innerHTML = this.getCarSVG(car.color, car.id);
    }

    buyCar() {
        const car = this.carDesigns[this.currentCarIndex];
        if (this.ownedCars.includes(this.currentCarIndex)) {
            this.showScreen('menu-screen');
            this.saveUserData();
            return;
        }

        if (this.userCoins >= car.price) {
            this.userCoins -= car.price;
            this.ownedCars.push(this.currentCarIndex);
            this.saveUserData();
            this.updateMenuStats();
            this.updateGaragePreview();
        } else {
            alert('Not enough coins!');
        }
    }

    getCarSVG(color, id = 'apex', isTraffic = false) {
        let extra = '';
        if (id === 'supra') extra = '<rect x="10" y="85" width="40" height="5" rx="1" fill="#222" />'; // Spoiler
        if (id === 'ferrari') extra = '<path d="M15 15 Q30 10 45 15" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="2" />'; // Hood lines
        
        return `
        <svg viewBox="0 0 60 100" width="100" height="160">
            <rect x="5" y="10" width="50" height="85" rx="10" fill="rgba(0,0,0,0.3)" />
            <path d="M10 20 Q10 5 30 5 Q50 5 50 20 L55 80 Q55 95 30 95 Q5 95 5 80 Z" fill="${color}" />
            <path d="M15 30 Q15 20 30 20 Q45 20 45 30 L42 45 Q30 48 18 45 Z" fill="#111" />
            <rect x="18" y="48" width="24" height="25" rx="2" fill="${color}" stroke="rgba(0,0,0,0.2)" />
            ${extra}
            <rect x="12" y="8" width="8" height="4" rx="2" fill="${isTraffic ? '#666' : '#fff'}" opacity="0.8" />
            <rect x="40" y="8" width="8" height="4" rx="2" fill="${isTraffic ? '#666' : '#fff'}" opacity="0.8" />
            <rect x="12" y="92" width="10" height="3" rx="1" fill="#ff0000" />
            <rect x="38" y="92" width="10" height="3" rx="1" fill="#ff0000" />
        </svg>`;
    }

    startRace() {
        this.showScreen('game-container');
        this.resetGame();
        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.gameLoop(t));
    }

    resetGame() {
        const car = this.carDesigns[this.currentCarIndex];
        this.score = 0;
        this.coins = 0;
        this.speed = 0;
        this.nitro = 100;
        this.distance = 0;
        this.isGameOver = false;
        this.traffic = [];
        this.collectibles = [];
        this.player.color = car.color;
        this.player.maxSpeed = car.speed;
        this.player.handling = car.handling;
        this.resetPlayerPosition();
        
        document.getElementById('game-over').classList.add('hidden');
    }

    gameLoop(timestamp) {
        if (this.isGameOver || this.isPaused) return;

        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.gameLoop(t));
    }

    update(dt) {
        // Handle Input & Physics
        const steeringSpeed = 0.5;
        const driftFactor = 0.15;
        
        if (this.keys['ArrowLeft']) {
            this.player.drift -= steeringSpeed;
            this.player.angle = Math.max(this.player.angle - 0.02, -0.2);
        } else if (this.keys['ArrowRight']) {
            this.player.drift += steeringSpeed;
            this.player.angle = Math.min(this.player.angle + 0.02, 0.2);
        } else {
            this.player.drift *= 0.9; // Friction
            this.player.angle *= 0.8;
        }

        this.player.x += this.player.drift;
        
        // Tilt effect based on movement
        this.player.angle = this.player.drift * 0.02;

        // Constraints
        const roadLeft = (this.canvas.width - this.roadWidth) / 2;
        const roadRight = roadLeft + this.roadWidth - this.player.width;
        if (this.player.x < roadLeft) {
            this.player.x = roadLeft;
            this.player.drift *= -0.5; // Bounce off edge
        }
        if (this.player.x > roadRight) {
            this.player.x = roadRight;
            this.player.drift *= -0.5;
        }

        // Speed Logic
        const targetMax = this.keys['Space'] && this.nitro > 0 ? this.player.maxSpeed * 1.5 : this.player.maxSpeed;
        if (this.keys['Space'] && this.nitro > 0) {
            this.isNitroActive = true;
            this.nitro -= 0.5;
        } else {
            this.isNitroActive = false;
            if (this.nitro < 100) this.nitro += 0.1;
        }

        if (this.speed < targetMax) this.speed += 0.1;
        else if (this.speed > targetMax) this.speed -= 0.2;

        if (this.keys['ArrowDown']) this.speed *= 0.95;

        // Road Scrolling
        this.roadOffset += this.speed;
        this.distance += this.speed / 100;
        this.score = Math.floor(this.distance * 10);

        // Spawn Traffic
        if (Math.random() < 0.02) {
            this.spawnTraffic();
        }

        // Spawn Collectibles
        if (Math.random() < 0.01) {
            this.spawnCollectible();
        }

        // Update Traffic
        this.traffic.forEach((car, index) => {
            car.y += (this.speed - car.speed);
            
            // Collision Detection
            if (this.checkCollision(this.player, car)) {
                this.endGame();
            }

            if (car.y > this.canvas.height + 100) {
                this.traffic.splice(index, 1);
            }
        });

        // Update Collectibles
        this.collectibles.forEach((item, index) => {
            item.y += this.speed;
            
            if (this.checkCollision(this.player, item)) {
                if (item.type === 'coin') {
                    this.coins++;
                    this.userCoins++;
                } else if (item.type === 'nitro') {
                    this.nitro = Math.min(this.nitro + 30, 200);
                }
                this.collectibles.splice(index, 1);
            }

            if (item.y > this.canvas.height + 100) {
                this.collectibles.splice(index, 1);
            }
        });

        // Update HUD
        document.getElementById('score-val').innerText = this.score;
        document.getElementById('coins-val').innerText = this.coins;
        document.getElementById('speed-val').innerText = Math.floor(this.speed * 10);
        document.getElementById('nitro-fill').style.height = (this.nitro / (this.carDesigns[this.currentCarIndex].nitro) * 100) + '%';
    }

    spawnTraffic() {
        const lane = Math.floor(Math.random() * this.laneCount);
        const roadLeft = (this.canvas.width - this.roadWidth) / 2;
        const x = roadLeft + (lane * (this.roadWidth / this.laneCount)) + (this.roadWidth / this.laneCount / 2) - (this.player.width / 2);
        
        // Don't spawn too close to others
        if (this.traffic.some(c => Math.abs(c.y) < 200 && Math.abs(c.x - x) < 20)) return;

        const design = this.carDesigns[Math.floor(Math.random() * this.carDesigns.length)];
        this.traffic.push({
            x: x,
            y: -200,
            width: this.player.width,
            height: this.player.height,
            speed: Math.random() * 5 + 5,
            color: design.color,
            id: design.id
        });
    }

    spawnCollectible() {
        const lane = Math.floor(Math.random() * this.laneCount);
        const roadLeft = (this.canvas.width - this.roadWidth) / 2;
        const x = roadLeft + (lane * (this.roadWidth / this.laneCount)) + (this.roadWidth / this.laneCount / 2) - 15;
        
        this.collectibles.push({
            x: x,
            y: -100,
            width: 30,
            height: 30,
            type: Math.random() > 0.8 ? 'nitro' : 'coin'
        });
    }

    checkCollision(a, b) {
        return a.x < b.x + b.width &&
               a.x + a.width > b.x &&
               a.y < b.y + b.height &&
               a.y + a.height > b.y;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw Road
        const roadLeft = (this.canvas.width - this.roadWidth) / 2;
        this.ctx.fillStyle = '#222';
        this.ctx.fillRect(roadLeft, 0, this.roadWidth, this.canvas.height);

        // Lane Markings
        this.ctx.setLineDash([40, 40]);
        this.ctx.lineDashOffset = -this.roadOffset;
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 4;
        
        for (let i = 1; i < this.laneCount; i++) {
            const x = roadLeft + (i * (this.roadWidth / this.laneCount));
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }

        // Road Borders
        this.ctx.setLineDash([]);
        this.ctx.strokeStyle = varColor('--primary');
        this.ctx.lineWidth = 6;
        this.ctx.strokeRect(roadLeft, 0, this.roadWidth, this.canvas.height);

        // Draw Collectibles
        this.collectibles.forEach(item => {
            this.ctx.fillStyle = item.type === 'coin' ? '#ffae00' : '#00f2ff';
            this.ctx.shadowBlur = 15;
            this.ctx.shadowColor = this.ctx.fillStyle;
            this.ctx.beginPath();
            if (item.type === 'coin') {
                this.ctx.arc(item.x + 15, item.y + 15, 12, 0, Math.PI * 2);
            } else {
                this.ctx.rect(item.x, item.y, 30, 30);
            }
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        });

        // Draw Traffic
        this.traffic.forEach(car => {
            this.drawCar(car.x, car.y, car.width, car.height, car.color, 0, car.id || 'apex', true);
        });

        // Draw Player
        const currentCar = this.carDesigns[this.currentCarIndex];
        this.drawCar(this.player.x, this.player.y, this.player.width, this.player.height, this.player.color, this.player.angle, currentCar.id);

        // Nitro Effects
        if (this.isNitroActive) {
            this.ctx.fillStyle = 'rgba(0, 242, 255, 0.3)';
            this.ctx.fillRect(this.player.x, this.player.y + this.player.height, this.player.width, 50);
        }
    }

    drawCar(x, y, w, h, color, angle, id = 'apex', isTraffic = false) {
        this.ctx.save();
        this.ctx.translate(x + w / 2, y + h / 2);
        this.ctx.rotate(angle);
        
        // Draw Car Shadow
        this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
        this.ctx.fillRect(-w/2 + 5, -h/2 + 5, w, h);

        // Draw Car Body
        this.ctx.fillStyle = color;
        this.roundRect(-w/2, -h/2, w, h, 8);
        this.ctx.fill();

        // Model Specific Details
        this.ctx.fillStyle = 'rgba(0,0,0,0.2)';
        if (id === 'supra') {
            // Spoiler
            this.ctx.fillStyle = '#222';
            this.ctx.fillRect(-w/2, h/2 - 5, w, 8);
        }
        if (id === 'ferrari') {
            // Sleek hood lines
            this.ctx.strokeStyle = 'rgba(0,0,0,0.3)';
            this.ctx.beginPath();
            this.ctx.moveTo(-w/4, -h/2 + 10);
            this.ctx.lineTo(w/4, -h/2 + 10);
            this.ctx.stroke();
        }

        // Windshield
        this.ctx.fillStyle = '#111';
        this.ctx.fillRect(-w/2 + 5, -h/2 + 15, w - 10, h * 0.2);

        // Lights
        this.ctx.fillStyle = isTraffic ? '#555' : '#fff';
        this.ctx.shadowBlur = isTraffic ? 0 : 10;
        this.ctx.shadowColor = '#fff';
        this.ctx.fillRect(-w/2 + 5, -h/2 + 2, 8, 4);
        this.ctx.fillRect(w/2 - 13, -h/2 + 2, 8, 4);

        this.ctx.fillStyle = '#f00';
        this.ctx.shadowColor = '#f00';
        this.ctx.fillRect(-w/2 + 5, h/2 - 6, 8, 4);
        this.ctx.fillRect(w/2 - 13, h/2 - 6, 8, 4);

        this.ctx.restore();
    }

    roundRect(x, y, width, height, radius) {
        this.ctx.beginPath();
        this.ctx.moveTo(x + radius, y);
        this.ctx.lineTo(x + width - radius, y);
        this.ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        this.ctx.lineTo(x + width, y + height - radius);
        this.ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        this.ctx.lineTo(x + radius, y + height);
        this.ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        this.ctx.lineTo(x, y + radius);
        this.ctx.quadraticCurveTo(x, y, x + radius, y);
        this.ctx.closePath();
    }

    endGame() {
        this.isGameOver = true;
        if (this.score > this.highScore) {
            this.highScore = this.score;
        }
        this.saveUserData();
        
        document.getElementById('final-score').innerText = this.score;
        document.getElementById('final-coins').innerText = this.coins;
        document.getElementById('game-over').classList.remove('hidden');
        this.updateMenuStats();
    }

    showLeaderboard(type = 'local') {
        this.showScreen('leaderboard-screen');
        const list = document.getElementById('leaderboard-list');
        const name = document.getElementById('username').value || 'RACER';
        
        if (type === 'local') {
            list.innerHTML = `
                <div class="lb-row"><span>1. ${name}</span> <span>${this.highScore}</span></div>
                <div class="lb-row"><span>2. GHOST_DRIVE</span> <span>2100</span></div>
                <div class="lb-row"><span>3. DRIFT_MASTER</span> <span>1500</span></div>
            `;
        } else {
            list.innerHTML = `
                <div class="lb-row" style="border-color: #ff0055"><span>1. PRO_GAMER_99</span> <span>99999</span></div>
                <div class="lb-row" style="border-color: #ff0055"><span>2. SPEED_GOD</span> <span>85000</span></div>
                <div class="lb-row" style="border-color: #ff0055"><span>3. NITRO_KING</span> <span>72000</span></div>
                <div class="lb-row" style="border-color: #ff0055"><span>4. ${name}</span> <span>${this.highScore}</span></div>
            `;
        }
    }
}

// Utility to get CSS variables
function varColor(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Initialize Game
window.onload = () => {
    window.game = new Game();
};
