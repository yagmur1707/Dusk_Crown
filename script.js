const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

canvas.width = 800;
canvas.height = 600;
// görseller
const playerSprite = new Image();
playerSprite.src = "assets/player.png";
const enemySprite = new Image();
enemySprite.src = "assets/enemy.png";
// değişkenler
let score = 0;
let wave = 1;
let gameOver = false;

let bullets = [];
let enemies = [];
let powerUps = [];

let fireTimer = 0;
let spawnTimer = 30;
let enemiesToSpawn = 6;

const keys = {};
window.addEventListener("keydown", (e) => {
    // Ok tuşlarının sayfayı kaydırmasını engelle
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
    }

    keys[e.key.toLowerCase()] = true;

    if (gameOver && e.key.toLowerCase() === "r") {
        resetGame();
    }
});

window.addEventListener("keyup", (e) => {
    keys[e.key.toLowerCase()] = false;
});

//oyuncu
const player = {
    x: canvas.width / 2 - 24,
    y: canvas.height / 2 - 24,
    width: 48,
    height: 48,
    speed: 4,
    hp: 3,
    maxHp: 5,
    invincibleTimer: 0,
    rapidFireTimer: 0,
    spreadShotTimer: 0
};

//fonksiyonlar
function resetGame() {
    player.x = canvas.width / 2 - 24;
    player.y = canvas.height / 2 - 24;
    player.hp = 3;
    player.invincibleTimer = 0;
    player.rapidFireTimer = 0;
    player.spreadShotTimer = 0;

    score = 0;
    wave = 1;
    gameOver = false;

    bullets = [];
    enemies = [];
    powerUps = [];
    enemiesToSpawn = 6;
    spawnTimer = 30;
}

function spawnEnemy() {
    const spawnPoints = [
        { x: canvas.width / 2 - 24, y: 10 },
        { x: canvas.width / 2 - 24, y: canvas.height - 58 },
        { x: 10, y: canvas.height / 2 - 24 },
        { x: canvas.width - 58, y: canvas.height / 2 - 24 }
    ];

    const spot = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];

    enemies.push({
        x: spot.x,
        y: spot.y,
        width: 48,
        height: 48,
        speed: 1.6 + Math.min(wave * 0.15, 2.0),
        hp: wave >= 3 ? 2 : 1
    });
}

function maybeDropPowerUp(x, y) {
    if (Math.random() > 0.25) return;

    const types = ["rapid", "spread", "heal"];
    const chosen = types[Math.floor(Math.random() * types.length)];

    powerUps.push({
        x: x + 12,
        y: y + 12,
        size: 22,
        type: chosen,
        lifeTimer: 480
    });
}
// hitbox çarpışma kontrolü
function isColliding(a, b) {
    const pad = 6;
    return (
        a.x + pad < b.x + b.width - pad &&
        a.x + a.width - pad > b.x + pad &&
        a.y + pad < b.y + b.height - pad &&
        a.y + a.height - pad > b.y + pad
    );
}

// mermi (tekli , 3lü atış)
function shoot(dirX, dirY) {
    const len = Math.hypot(dirX, dirY);
    const nx = dirX / len;
    const ny = dirY / len;
    const bulletSpeed = 9;
    const baseAngle = Math.atan2(ny, nx);

    const angles = player.spreadShotTimer > 0
        ? [baseAngle - 0.25, baseAngle, baseAngle + 0.25]
        : [baseAngle];

    for (const angle of angles) {
        bullets.push({
            x: player.x + player.width / 2 - 4,
            y: player.y + player.height / 2 - 4,
            vx: Math.cos(angle) * bulletSpeed,
            vy: Math.sin(angle) * bulletSpeed,
            width: 8,
            height: 8
        });
    }
}

//updaye döngüsü
function update(){
    if (gameOver) return;

    //sayaçları azaltma
    if (fireTimer > 0) fireTimer--;
    if (player.invincibleTimer > 0) player.invincibleTimer--;
    if (player.rapidFireTimer > 0) player.rapidFireTimer--;
    if (player.spreadShotTimer > 0) player.spreadShotTimer--;
    // 1) oyuncu hareketi
    let moveX = 0;
    let moveY = 0;
    if (keys["w"]) moveY -= 1;
    if (keys["s"]) moveY += 1;
    if (keys["a"]) moveX -= 1;
    if (keys["d"]) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
        const len = Math.hypot(moveX, moveY);
        player.x += (moveX / len) * player.speed;
        player.y += (moveY / len) * player.speed;
    }
    //duvar sınırları
   player.x = Math.max(20, Math.min(canvas.width - player.width - 20, player.x));
   player.y = Math.max(20, Math.min(canvas.height - player.height - 20, player.y));
    //2)8 yön ateş etme ok tuşları
    let shootX = 0;
    let shootY = 0;
    if (keys["arrowup"]) shootY -= 1;
    if (keys["arrowdown"]) shootY += 1;
    if (keys["arrowleft"]) shootX -= 1;
    if (keys["arrowright"]) shootX += 1;

    const currentCooldown = player.rapidFireTimer > 0 ? 6 : 13;
    if ((shootX !== 0 || shootY !== 0) && fireTimer === 0) {
        shoot(shootX, shootY);
        fireTimer = currentCooldown;
    }
    //3)mermi hareket
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].x += bullets[i].vx;
        bullets[i].y += bullets[i].vy;

        if (
            bullets[i].x < 0 || bullets[i].x > canvas.width ||
            bullets[i].y < 0 || bullets[i].y > canvas.height
        ) {
            bullets.splice(i, 1);
        }
    }
    //4) dalga üretimi
    if (enemiesToSpawn > 0) {
        spawnTimer--;
        if (spawnTimer <= 0) {
            spawnEnemy();
            enemiesToSpawn--;
            spawnTimer = Math.max(25, 75 - wave * 5);
        }
    } else if (enemies.length === 0) {
        wave++;
        enemiesToSpawn = 5 + wave * 3;
        spawnTimer = 60;
    }
    //5) düşman hareketi
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];

        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0) {
            e.x += (dx / dist) * e.speed;
            e.y += (dy / dist) * e.speed;
        }
        //merminin düşmana çarpması
        let enemyKilled = false;
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (isColliding(bullets[j], e)) {
                bullets.splice(j, 1);
                e.hp--;
                if (e.hp <= 0) {
                    score += 100;
                    maybeDropPowerUp(e.x, e.y);
                    enemies.splice(i, 1);
                    enemyKilled = true;
                }
                break;
            }
        }
        if (enemyKilled) continue;
        //düşamn oyuncu çarpması
        if (player.invincibleTimer === 0 && isColliding(player, e)) {
            player.hp--;
            player.invincibleTimer = 90;
            enemies.splice(i, 1);

            if (player.hp <= 0) {
                gameOver = true;
            }
        }
    }

    //6) power upları toplama
    for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i];
        p.lifeTimer--;

        if (p.lifeTimer <= 0) {
            powerUps.splice(i, 1);
            continue;
        }

        const box = { x: p.x, y: p.y, width: p.size, height: p.size };
        if (isColliding(player, box)) {
            if (p.type === "rapid") player.rapidFireTimer = 360;
            if (p.type === "spread") player.spreadShotTimer = 360;
            if (p.type === "heal" && player.hp < player.maxHp) player.hp++;
            score += 50;
            powerUps.splice(i, 1);
        }
    }

}

//çizim döngüsü
function drawArena() {
    ctx.fillStyle = "#0D0221";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(255, 46, 136, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    ctx.fillStyle = "rgba(0, 245, 212, 0.2)";
    ctx.fillRect(canvas.width / 2 - 35, 0, 70, 12);
    ctx.fillRect(canvas.width / 2 - 35, canvas.height - 12, 70, 12);
    ctx.fillRect(0, canvas.height / 2 - 35, 12, 70);
    ctx.fillRect(canvas.width - 12, canvas.height / 2 - 35, 12, 70);
}

function drawUI() {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 18px 'Courier New', monospace";
    ctx.textAlign = "left";
    ctx.fillText("SKOR: " + score, 24, 34);

    ctx.textAlign = "center";
    ctx.fillStyle = "#00F5D4";
    ctx.fillText("DALGA " + wave, canvas.width / 2, 34);

    ctx.textAlign = "right";
    ctx.fillStyle = "#FF2E88";
    ctx.fillText("CAN: " + "♥ ".repeat(Math.max(0, player.hp)), canvas.width - 24, 34);

    ctx.textAlign = "left";
    ctx.font = "14px 'Courier New', monospace";
    if (player.rapidFireTimer > 0) {
        ctx.fillStyle = "#FEE440";
        ctx.fillText("SERI ATIS AKTIF", 24, canvas.height - 20);
    }
    if (player.spreadShotTimer > 0) {
        ctx.fillStyle = "#00F5D4";
        ctx.fillText("3'LU ATIS AKTIF", 220, canvas.height - 20);
    }
}

function draw() {
    drawArena();

    // Güçlendirmeler
    for (const p of powerUps) {
        if (p.type === "rapid") ctx.fillStyle = "#FEE440";
        else if (p.type === "spread") ctx.fillStyle = "#00F5D4";
        else ctx.fillStyle = "#FF2E88";

        ctx.fillRect(p.x, p.y, p.size, p.size);
        ctx.strokeStyle = "#FFFFFF";
        ctx.strokeRect(p.x, p.y, p.size, p.size);
    }

    // Mermiler
    ctx.fillStyle = "#00F5D4";
    for (const b of bullets) {
        ctx.fillRect(b.x, b.y, b.width, b.height);
    }

    // Oyuncu
    if (player.invincibleTimer === 0 || Math.floor(player.invincibleTimer / 6) % 2 === 0) {
        if (playerSprite.complete && playerSprite.naturalWidth > 0) {
            ctx.drawImage(playerSprite, player.x, player.y, player.width, player.height);
        } else {
            ctx.fillStyle = "#00F5D4";
            ctx.fillRect(player.x, player.y, player.width, player.height);
        }
    }

    // Düşmanlar
    for (const e of enemies) {
        if (enemySprite.complete && enemySprite.naturalWidth > 0) {
            ctx.drawImage(enemySprite, e.x, e.y, e.width, e.height);
        } else {
            ctx.fillStyle = "#FF2E88";
            ctx.fillRect(e.x, e.y, e.width, e.height);
        }
    }

    drawUI();

    // Game Over Ekranı
    if (gameOver) {
        ctx.fillStyle = "rgba(13, 2, 33, 0.85)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.textAlign = "center";

        ctx.fillStyle = "#FF2E88";
        ctx.font = "bold 46px 'Courier New', monospace";
        ctx.fillText("OYUN BITTI", canvas.width / 2, canvas.height / 2 - 30);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "22px 'Courier New', monospace";
        ctx.fillText("Skorun: " + score + "  |  Dalga: " + wave, canvas.width / 2, canvas.height / 2 + 20);

        ctx.fillStyle = "#00F5D4";
        ctx.font = "18px 'Courier New', monospace";
        ctx.fillText("Tekrar oynamak icin [R] tusuna bas", canvas.width / 2, canvas.height / 2 + 65);
    }
}

// --- 7. ANA DÖNGÜ ---
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

gameLoop();