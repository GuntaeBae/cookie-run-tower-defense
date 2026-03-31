// Basic Three.js setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 200); // 안개 추가로 끝없는 지평선 효과 연출
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.shadowMap.enabled = true; // 그림자 활성화
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 부드러운 그림자
renderer.setSize(window.innerWidth, window.innerHeight);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5);
directionalLight.position.set(5, 10, 7.5);
directionalLight.castShadow = true; // 빛이 그림자를 만들도록 설정
directionalLight.shadow.mapSize.width = 1024;
directionalLight.shadow.mapSize.height = 1024;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 50;
scene.add(directionalLight);

// Moon Mesh
const moonGeometry = new THREE.SphereGeometry(2, 32, 32);
const moonTexture = createTexture('moon');
const moonMaterial = new THREE.MeshStandardMaterial({ 
    map: moonTexture,
    color: 0xffffff, 
    emissive: 0x222222,
    emissiveIntensity: 0.2 
});
const moon = new THREE.Mesh(moonGeometry, moonMaterial);
scene.add(moon);

// Texture Helper
function createTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (type === 'grass') {
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5000; i++) {
            ctx.fillStyle = Math.random() < 0.5 ? '#45a049' : '#66bb6a';
            ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
    } else if (type === 'dirt') {
        ctx.fillStyle = '#8D6E63';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5000; i++) {
            ctx.fillStyle = Math.random() < 0.5 ? '#795548' : '#A1887F';
            ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
    } else if (type === 'moon') {
        ctx.fillStyle = '#dddddd';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 40; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = Math.random() * 20 + 5;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = '#bbbbbb';
            ctx.fill();
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

// Game board
const groundGeometry = new THREE.PlaneGeometry(1000, 1000); // 바닥 크기 대폭 확대
const grassTexture = createTexture('grass');
grassTexture.repeat.set(200, 200); // 텍스처 반복 횟수 증가
const groundMaterial = new THREE.MeshStandardMaterial({ map: grassTexture });
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.receiveShadow = true; // 바닥이 그림자를 받도록 설정
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Path for balloons
const path = new THREE.Path();
path.moveTo(-10, 0, 0);
path.lineTo(10, 0, 0);

const roadTexture = createTexture('dirt');
const roadGeometry = new THREE.PlaneGeometry(20, 2);
const roadMaterial = new THREE.MeshStandardMaterial({ map: roadTexture });
const road = new THREE.Mesh(roadGeometry, roadMaterial);
road.receiveShadow = true;
road.rotation.x = -Math.PI / 2;
road.position.y = 0.01;
scene.add(road);


camera.position.set(0, 15, 20);

// OrbitControls 설정
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; // 부드러운 움직임
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.05; // 카메라가 바닥 아래로 내려가지 않도록 제한
controls.minDistance = 5; // 최소 줌 거리
controls.maxDistance = 100; // 최대 줌 거리
controls.screenSpacePanning = false; // 마우스 오른쪽 드래그 시 Y축 높이 고정


// UI Event Listeners
let jellyCountElement;
let unitButtons;

let jelly = 100;
let selectedUnit = null;
let selectedTower = null;
let isDragging = false;
let isValidPlacement = false;
const towers = [];
const jellyCosts = {
    gingerbrave: 50,
    strawberry: 75,
    snowsugar: 100,
    jellyfarm: 100,
    goldencheese: 100
};

const ghostTower = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
);
ghostTower.visible = false;
scene.add(ghostTower);



const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

window.addEventListener('mousemove', (event) => {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    if (selectedUnit && isDragging) {
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObject(ground);
        if (intersects.length > 0) {
            const point = intersects[0].point;
            ghostTower.position.copy(point);
            ghostTower.position.y = 0.5;
            ghostTower.visible = true;
            
            let valid = true;

            // 도로 위인지 확인 (Z축 범위 -1 ~ 1)
            if (Math.abs(point.z) < 1.0) {
                valid = false;
            }

            // 다른 유닛과 겹치는지 확인
            if (valid) {
                for (const tower of towers) {
                    const dist = new THREE.Vector2(point.x, point.z).distanceTo(new THREE.Vector2(tower.mesh.position.x, tower.mesh.position.z));
                    if (dist < 1.0) {
                        valid = false;
                        break;
                    }
                }
            }

            isValidPlacement = valid;
            if (valid) {
                ghostTower.material.color.setHex(0x00ff00); // 초록색 (설치 가능)
            } else {
                ghostTower.material.color.setHex(0xff0000); // 빨간색 (설치 불가)
            }
        } else {
            ghostTower.visible = false;
            isValidPlacement = false;
        }
    }
});

let waveInfoElement;
let waveTimerElement;

let wave = 0;
let waveInProgress = false;

function startNextWave() {
    wave++;
    if (waveInfoElement) waveInfoElement.innerText = `웨이브: ${wave}`;
    waveInProgress = true;
    if (waveTimerElement) waveTimerElement.innerText = '웨이브 진행 중!';

    // 웨이브가 커질수록 적들이 더 많아짐 (기본 3마리 + 웨이브당 2마리 추가)
    const balloonCount = 3 + (wave * 2);
    let spawnedCount = 0;

    for (let i = 0; i < balloonCount; i++) {
        setTimeout(() => {
            if (gameOver) return; // 게임 오버 시 소환 중단
            // 웨이브가 커질수록 적 체력 증가 (spawnBalloon에 wave 전달됨)
            spawnBalloon(wave); 
            spawnedCount++;

            // 모든 적이 소환된 후 웨이브 종료 체크 시작
            if (spawnedCount === balloonCount) {
                checkWaveEnd();
            }
        }, i * 800); // 소환 간격을 조금 줄임
    }
}

function checkWaveEnd() {
    const waveCheckInterval = setInterval(() => {
        if (gameOver) { // 게임 오버 시 체크 중단
            clearInterval(waveCheckInterval);
            return;
        }
        if (balloons.length === 0) {
            clearInterval(waveCheckInterval);
            waveInProgress = false;
            jelly += 50 + wave * 10; // End of wave jelly bonus
            if (jellyCountElement) jellyCountElement.innerText = `젤리: ${jelly}`;
            
            // 다음 웨이브 카운트다운 시작
            startWaveTimer();
        }
    }, 1000);
}

function startWaveTimer() {
    let timeLeft = 5; // 5초 휴식
    if (waveTimerElement) waveTimerElement.innerText = `다음 웨이브까지: ${timeLeft}초`;

    const timerInterval = setInterval(() => {
        timeLeft--;
        if (waveTimerElement) waveTimerElement.innerText = `다음 웨이브까지: ${timeLeft}초`;

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            startNextWave();
        }
    }, 1000);
}


window.addEventListener('mouseup', () => {
    if (selectedUnit && isDragging && isValidPlacement) {
        const spawnPos = ghostTower.position.clone();
        spawnPos.y = 0;
        const tower = new Tower(spawnPos, selectedUnit);
        towers.push(tower);

        jelly -= jellyCosts[selectedUnit];
        jellyCountElement.innerText = `젤리: ${jelly}`;
    }
    
    selectedUnit = null;
    isDragging = false;
    ghostTower.visible = false;
    isValidPlacement = false;
});

// 업그레이드 UI 요소
let upgradeUi;
let upgradeInfo;
let upgradeBtn;
let sellBtn;
let closeUpgradeBtn;

// 타워 선택 (클릭) 이벤트
window.addEventListener('click', (event) => {
    // 설치 모드이거나 드래그 중이면 무시
    if (selectedUnit || isDragging) return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    // 타워 메쉬들만 대상으로 교차 검사
    const towerMeshes = towers.map(t => t.mesh);
    const intersects = raycaster.intersectObjects(towerMeshes, true); // true for recursive (그룹 내부 확인)

    if (intersects.length > 0) {
        // 클릭된 메쉬의 최상위 부모(Group)를 찾아서 연결된 Tower 객체 가져오기
        let targetObj = intersects[0].object;
        while(targetObj.parent && !targetObj.userData.tower) {
            targetObj = targetObj.parent;
        }
        
        if (targetObj.userData.tower) {
            selectedTower = targetObj.userData.tower;
            showUpgradeUi();
        }
    } else {
        // 빈 곳 클릭 시 UI 닫기 (UI 내부 클릭 제외)
        if (!event.target.closest('#upgrade-ui') && !event.target.closest('.unit-button')) {
            hideUpgradeUi();
        }
    }
});

// 유닛 더블 클릭 업그레이드 이벤트 (왼쪽 버튼)
window.addEventListener('dblclick', (event) => {
    if (selectedUnit || isDragging) return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const towerMeshes = towers.map(t => t.mesh);
    const intersects = raycaster.intersectObjects(towerMeshes, true);

    if (intersects.length > 0) {
        let targetObj = intersects[0].object;
        while(targetObj.parent && !targetObj.userData.tower) {
            targetObj = targetObj.parent;
        }
        
        if (targetObj.userData.tower) {
            const tower = targetObj.userData.tower;
            // 모든 유닛 업그레이드 가능
            const success = tower.upgrade();
            if (success) {
                playShootSound();
                if (selectedTower === tower) {
                    updateUpgradeUiText();
                }
            } else {
                alert('젤리가 부족합니다!');
            }
        }
    }
});

// 오른쪽 더블 클릭 판매 이벤트
let lastRightClickTime = 0;
window.addEventListener('contextmenu', (e) => e.preventDefault()); // 우클릭 메뉴 방지

window.addEventListener('mousedown', (event) => {
    if (event.button === 2) { // Right click
        const currentTime = new Date().getTime();
        if (currentTime - lastRightClickTime < 300) {
            // Double right click detected
            handleRightDoubleClick(event);
            lastRightClickTime = 0;
        } else {
            lastRightClickTime = currentTime;
        }
    }
});

function handleRightDoubleClick(event) {
    if (selectedUnit || isDragging) return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const towerMeshes = towers.map(t => t.mesh);
    const intersects = raycaster.intersectObjects(towerMeshes, true);

    if (intersects.length > 0) {
        let targetObj = intersects[0].object;
        while(targetObj.parent && !targetObj.userData.tower) {
            targetObj = targetObj.parent;
        }
        
        if (targetObj.userData.tower) {
            const tower = targetObj.userData.tower;
            
            // 판매 로직
            const refund = Math.floor(tower.totalCost * 0.7);
            jelly += refund;
            if (jellyCountElement) jellyCountElement.innerText = `젤리: ${Math.floor(jelly)}`;
            
            createFloatingText(tower.mesh.position, refund);
            
            scene.remove(tower.mesh);
            const index = towers.indexOf(tower);
            if (index > -1) towers.splice(index, 1);
            
            playShootSound();
            hideUpgradeUi();
            
            if (selectedTower === tower) selectedTower = null;
        }
    }
}

function showUpgradeUi() {
    if (!selectedTower) return;
    upgradeUi.style.display = 'block';
    updateUpgradeUiText();
}

function hideUpgradeUi() {
    upgradeUi.style.display = 'none';
    selectedTower = null;
}

function updateUpgradeUiText() {
    if (!selectedTower) return;
    if (selectedTower.type === 'jellyfarm') {
        upgradeInfo.innerText = `레벨: ${selectedTower.level} | 생산량: ${selectedTower.jellyRate}/10초`;
    } else {
        upgradeInfo.innerText = `레벨: ${selectedTower.level} | 데미지: ${selectedTower.damage} | 사거리: ${selectedTower.range}`;
    }
    upgradeBtn.innerText = `업그레이드 (${selectedTower.upgradeCost} 젤리)`;
    
    const refund = Math.floor(selectedTower.totalCost * 0.7);
    sellBtn.innerText = `판매 (+${refund} 젤리)`;
}


const projectiles = [];
const particles = [];
const floatingTexts = [];
const shockwaves = [];
const runes = [];
const holograms = [];
const lightnings = [];
const projectileSpeed = 10;

// Audio Context Setup (Web Audio API)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playShootSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(600, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.15);

    gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.15);
}

function playExplosionSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;

    // 1. "쿵" 하는 저음 (Low frequency oscillator)
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(0.01, t + 0.5);
    
    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
    
    osc.connect(oscGain);
    oscGain.connect(audioCtx.destination);
    osc.start();
    osc.stop(t + 0.5);

    // 2. "콰광" 하는 파열음 (Noise)
    const bufferSize = audioCtx.sampleRate * 0.5;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1);
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.2, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

    noise.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);
    noise.start();
}

function playBirdSound() {
    if (audioCtx.state === 'suspended') return;
    
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2000 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(3000 + Math.random() * 500, t + 0.1);
    
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 0.05);
    gain.gain.linearRampToValueAtTime(0, t + 0.15);
    
    osc.start(t);
    osc.stop(t + 0.15);
}

function playCricketSound() {
    if (audioCtx.state === 'suspended') return;

    const t = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        const startTime = t + i * 0.08;
        osc.type = 'triangle';
        osc.frequency.value = 4000 + Math.random() * 200;
        
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.03, startTime + 0.02);
        gain.gain.linearRampToValueAtTime(0, startTime + 0.06);
        
        osc.start(startTime);
        osc.stop(startTime + 0.06);
    }
}

function createTowerVisuals(type) {
    const mesh = new THREE.Group();
    let staffPivot = null;
    let snowKing = null;
    let projectileSpawnPoint = null;
    let wings = null;

    if (type === 'gingerbrave') {
        const modelGroup = new THREE.Group();
        mesh.add(modelGroup);

        const cookieMat = new THREE.MeshStandardMaterial({ color: 0xCD853F, roughness: 0.8 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
        const blackMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const redMat = new THREE.MeshStandardMaterial({ color: 0xD32F2F });

        const bodyGeo = new THREE.CapsuleGeometry(0.25, 0.4, 4, 8);
        const body = new THREE.Mesh(bodyGeo, cookieMat);
        body.position.y = 0.6;
        body.castShadow = true;
        modelGroup.add(body);

        const headGeo = new THREE.SphereGeometry(0.35, 32, 32);
        const head = new THREE.Mesh(headGeo, cookieMat);
        head.position.y = 1.05;
        head.castShadow = true;
        modelGroup.add(head);

        const eyeGeo = new THREE.SphereGeometry(0.06, 16, 16);
        const leftEye = new THREE.Mesh(eyeGeo, whiteMat);
        leftEye.position.set(-0.12, 1.1, 0.28);
        modelGroup.add(leftEye);
        const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 16), blackMat);
        leftPupil.position.set(-0.12, 1.1, 0.33);
        modelGroup.add(leftPupil);

        const rightEye = new THREE.Mesh(eyeGeo, whiteMat);
        rightEye.position.set(0.12, 1.1, 0.28);
        modelGroup.add(rightEye);
        const rightPupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 16), blackMat);
        rightPupil.position.set(0.12, 1.1, 0.33);
        modelGroup.add(rightPupil);

        const mouthGeo = new THREE.TorusGeometry(0.08, 0.02, 8, 16, Math.PI);
        const mouth = new THREE.Mesh(mouthGeo, whiteMat);
        mouth.rotation.x = Math.PI;
        mouth.position.set(0, 1.0, 0.3);
        modelGroup.add(mouth);

        const btnGeo = new THREE.SphereGeometry(0.05, 16, 16);
        const btn1 = new THREE.Mesh(btnGeo, whiteMat);
        btn1.position.set(0, 0.65, 0.23);
        modelGroup.add(btn1);
        const btn2 = new THREE.Mesh(btnGeo, whiteMat);
        btn2.position.set(0, 0.5, 0.23);
        modelGroup.add(btn2);

        const armGeo = new THREE.CapsuleGeometry(0.08, 0.3, 4, 8);
        const leftArm = new THREE.Mesh(armGeo, cookieMat);
        leftArm.position.set(-0.35, 0.6, 0);
        leftArm.rotation.z = Math.PI / 3;
        leftArm.castShadow = true;
        modelGroup.add(leftArm);

        const rightArm = new THREE.Mesh(armGeo, cookieMat);
        rightArm.position.set(0.35, 0.6, 0);
        rightArm.rotation.z = -Math.PI / 3;
        rightArm.castShadow = true;
        modelGroup.add(rightArm);

        const legGeo = new THREE.CapsuleGeometry(0.1, 0.3, 4, 8);
        const leftLeg = new THREE.Mesh(legGeo, cookieMat);
        leftLeg.position.set(-0.15, 0.2, 0);
        leftLeg.castShadow = true;
        modelGroup.add(leftLeg);

        const rightLeg = new THREE.Mesh(legGeo, cookieMat);
        rightLeg.position.set(0.15, 0.2, 0);
        rightLeg.castShadow = true;
        modelGroup.add(rightLeg);

        staffPivot = new THREE.Group();
        modelGroup.add(staffPivot);
        staffPivot.position.set(0.4, 0.5, 0.2);

        const caneGroup = new THREE.Group();
        const stickGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8);
        const stick = new THREE.Mesh(stickGeo, whiteMat);
        stick.position.y = 0.2;
        caneGroup.add(stick);
        
        for(let i=0; i<5; i++) {
            const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.05, 8), redMat);
            stripe.position.y = -0.1 + i * 0.15;
            caneGroup.add(stripe);
        }
        
        const hookGeo = new THREE.TorusGeometry(0.1, 0.04, 8, 16, Math.PI);
        const hook = new THREE.Mesh(hookGeo, whiteMat);
        hook.position.set(-0.1, 0.6, 0);
        hook.rotation.z = Math.PI / 2;
        caneGroup.add(hook);
        
        staffPivot.add(caneGroup);

        projectileSpawnPoint = new THREE.Group();
        projectileSpawnPoint.position.set(-0.1, 0.8, 0);
        staffPivot.add(projectileSpawnPoint);

    } else if (type === 'strawberry') {
        const modelGroup = new THREE.Group();
        mesh.add(modelGroup);
        
        const hoodColor = 0xE91E63;
        const hairColor = 0xFF80AB;
        const faceColor = 0xFFE0BD;
        
        const hoodMat = new THREE.MeshStandardMaterial({ color: hoodColor, roughness: 0.7 });
        const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.5 });
        const faceMat = new THREE.MeshStandardMaterial({ color: faceColor });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const blackMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const greenMat = new THREE.MeshStandardMaterial({ color: 0x32CD32 });
        const seedMat = new THREE.MeshStandardMaterial({ color: 0xFFD700 });

        const hoodGeo = new THREE.SphereGeometry(0.5, 32, 32);
        const hood = new THREE.Mesh(hoodGeo, hoodMat);
        hood.position.set(0, 0.85, 0);
        hood.scale.set(1.1, 1.05, 1.1); 
        hood.castShadow = true;
        modelGroup.add(hood);

        const seedGeo = new THREE.SphereGeometry(0.03, 4, 4);
        for(let i=0; i<30; i++) {
            const seed = new THREE.Mesh(seedGeo, seedMat);
            const phi = Math.random() * Math.PI;
            const theta = Math.random() * Math.PI * 2;
            const x = Math.sin(phi) * Math.cos(theta);
            const y = Math.cos(phi);
            const z = Math.sin(phi) * Math.sin(theta);
            if (z > 0.3 && y > -0.2) continue;
            const r = 0.49; 
            seed.position.set(r * x * 1.1, 0.85 + r * y * 1.05, r * z * 1.1);
            modelGroup.add(seed);
        }

        const stemGeo = new THREE.CylinderGeometry(0.03, 0.02, 0.15, 8);
        const stem = new THREE.Mesh(stemGeo, greenMat);
        stem.position.set(0, 1.35, 0);
        stem.rotation.z = 0.2;
        modelGroup.add(stem);
        
        const leafGeo = new THREE.ConeGeometry(0.1, 0.25, 8);
        for(let i=0; i<5; i++) {
            const leaf = new THREE.Mesh(leafGeo, greenMat);
            leaf.position.set(0, 1.3, 0);
            leaf.rotation.z = Math.PI / 2.5;
            leaf.rotation.y = i * (Math.PI * 2 / 5);
            modelGroup.add(leaf);
        }

        const faceGeo = new THREE.SphereGeometry(0.35, 32, 32);
        const face = new THREE.Mesh(faceGeo, faceMat);
        face.position.set(0, 0.85, 0.25);
        modelGroup.add(face);

        const bangGeo = new THREE.SphereGeometry(0.12, 16, 16);
        const bang1 = new THREE.Mesh(bangGeo, hairMat);
        bang1.position.set(0, 1.08, 0.52);
        bang1.scale.set(1, 0.5, 0.5);
        modelGroup.add(bang1);
        
        const bang2 = new THREE.Mesh(bangGeo, hairMat);
        bang2.position.set(-0.18, 1.05, 0.48);
        bang2.scale.set(1, 0.6, 0.5);
        bang2.rotation.z = 0.3;
        modelGroup.add(bang2);

        const bang3 = new THREE.Mesh(bangGeo, hairMat);
        bang3.position.set(0.18, 1.05, 0.48);
        bang3.scale.set(1, 0.6, 0.5);
        bang3.rotation.z = -0.3;
        modelGroup.add(bang3);

        const eyeGeo = new THREE.SphereGeometry(0.05, 16, 16);
        const leftEye = new THREE.Mesh(eyeGeo, blackMat);
        leftEye.position.set(-0.12, 0.9, 0.55);
        modelGroup.add(leftEye);
        
        const highlightGeo = new THREE.SphereGeometry(0.02, 8, 8);
        const leftHighlight = new THREE.Mesh(highlightGeo, whiteMat);
        leftHighlight.position.set(-0.14, 0.92, 0.58);
        modelGroup.add(leftHighlight);

        const rightEye = new THREE.Mesh(eyeGeo, blackMat);
        rightEye.position.set(0.12, 0.9, 0.55);
        modelGroup.add(rightEye);

        const rightHighlight = new THREE.Mesh(highlightGeo, whiteMat);
        rightHighlight.position.set(0.10, 0.92, 0.58);
        modelGroup.add(rightHighlight);

        const blushGeo = new THREE.SphereGeometry(0.045, 16, 16);
        const leftBlush = new THREE.Mesh(blushGeo, new THREE.MeshStandardMaterial({ color: 0xFF1493 }));
        leftBlush.position.set(-0.22, 0.82, 0.48);
        modelGroup.add(leftBlush);
        const rightBlush = new THREE.Mesh(blushGeo, new THREE.MeshStandardMaterial({ color: 0xFF1493 }));
        rightBlush.position.set(0.22, 0.82, 0.48);
        modelGroup.add(rightBlush);

        const mouthGeo = new THREE.TorusGeometry(0.03, 0.01, 8, 16, Math.PI);
        const mouth = new THREE.Mesh(mouthGeo, blackMat);
        mouth.rotation.x = Math.PI;
        mouth.position.set(0, 0.78, 0.56);
        modelGroup.add(mouth);

        const bodyGeo = new THREE.ConeGeometry(0.45, 0.6, 32);
        const body = new THREE.Mesh(bodyGeo, hoodMat);
        body.position.y = 0.35;
        body.castShadow = true;
        modelGroup.add(body);

        const stringGeo = new THREE.CapsuleGeometry(0.02, 0.25, 4, 8);
        const leftString = new THREE.Mesh(stringGeo, whiteMat);
        leftString.position.set(-0.12, 0.5, 0.4);
        leftString.rotation.x = -0.2;
        modelGroup.add(leftString);
        
        const rightString = new THREE.Mesh(stringGeo, whiteMat);
        rightString.position.set(0.12, 0.5, 0.4);
        rightString.rotation.x = -0.2;
        modelGroup.add(rightString);

        const armGeo = new THREE.CapsuleGeometry(0.1, 0.28, 4, 8);
        const leftArm = new THREE.Mesh(armGeo, hoodMat);
        leftArm.position.set(-0.35, 0.45, 0.1);
        leftArm.rotation.z = Math.PI / 3;
        leftArm.rotation.x = 0.5;
        leftArm.castShadow = true;
        modelGroup.add(leftArm);
        
        const rightArm = new THREE.Mesh(armGeo, hoodMat);
        rightArm.position.set(0.35, 0.45, 0.1);
        rightArm.rotation.z = -Math.PI / 3;
        rightArm.rotation.x = 0.5;
        rightArm.castShadow = true;
        modelGroup.add(rightArm);

        staffPivot = new THREE.Group();
        modelGroup.add(staffPivot);
        staffPivot.position.set(0.4, 0.35, 0.3);
        
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), whiteMat);
        stick.position.set(0, 0.3, 0);
        stick.rotation.x = Math.PI / 6;
        staffPivot.add(stick);
        
        const candyGroup = new THREE.Group();
        candyGroup.position.set(0, 0.9, 0.2);
        candyGroup.rotation.x = Math.PI / 6;
        staffPivot.add(candyGroup);

        const candyGeo = new THREE.SphereGeometry(0.35, 32, 32);
        const candyMat = new THREE.MeshStandardMaterial({ color: 0xFF69B4, roughness: 0.3 });
        const candy = new THREE.Mesh(candyGeo, candyMat);
        candyGroup.add(candy);

        projectileSpawnPoint = new THREE.Group();
        candyGroup.add(projectileSpawnPoint);

        const swirlMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });
        const swirl1 = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 16, 32), swirlMat);
        swirl1.position.z = 0.28;
        candyGroup.add(swirl1);
        
        const swirl2 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 16, 32), swirlMat);
        swirl2.position.z = 0.32;
        candyGroup.add(swirl2);

        const swirl1b = swirl1.clone();
        swirl1b.position.z = -0.28;
        candyGroup.add(swirl1b);
        const swirl2b = swirl2.clone();
        swirl2b.position.z = -0.32;
        candyGroup.add(swirl2b);

    } else if (type === 'goldencheese') {
        const modelGroup = new THREE.Group();
        mesh.add(modelGroup);
        
        // Flying Position: 모델 전체를 공중에 띄움
        modelGroup.position.y = 1.2;

        // Materials
        const goldMat = new THREE.MeshStandardMaterial({ 
            color: 0xFFD700, 
            metalness: 0.9, 
            roughness: 0.2,
            emissive: 0x554400,
            emissiveIntensity: 0.2
        });
        const darkGoldMat = new THREE.MeshStandardMaterial({ color: 0xB8860B, metalness: 0.8, roughness: 0.4 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0x8D5524 }); // Cookie dough skin
        const gemMat = new THREE.MeshStandardMaterial({ 
            color: 0x00FFFF, 
            emissive: 0x00FFFF, 
            emissiveIntensity: 1.0,
            transparent: true,
            opacity: 0.9
        });
        const yellowGemMat = new THREE.MeshStandardMaterial({ 
            color: 0xFFFF00, 
            emissive: 0xFFFF00, 
            emissiveIntensity: 1.0,
            transparent: true,
            opacity: 0.9
        });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });
        const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

        // 1. Body
        const bodyGroup = new THREE.Group();
        modelGroup.add(bodyGroup);

        // Dress/Armor
        const dressGeo = new THREE.ConeGeometry(0.25, 0.6, 16, 1, true);
        const dress = new THREE.Mesh(dressGeo, goldMat);
        dress.position.y = 0.1;
        dress.scale.z = 0.8;
        bodyGroup.add(dress);

        const chestGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.4, 8);
        const chest = new THREE.Mesh(chestGeo, darkGoldMat);
        chest.position.y = 0.5;
        chest.castShadow = true;
        bodyGroup.add(chest);

        // Collar/Necklace
        const collarGeo = new THREE.TorusGeometry(0.15, 0.04, 8, 16);
        const collar = new THREE.Mesh(collarGeo, gemMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.7;
        bodyGroup.add(collar);

        // 2. Head
        const headGroup = new THREE.Group();
        headGroup.position.y = 0.85;
        modelGroup.add(headGroup);

        const headGeo = new THREE.SphereGeometry(0.28, 32, 32);
        const head = new THREE.Mesh(headGeo, skinMat);
        head.castShadow = true;
        headGroup.add(head);

        // Hair (Flowing Yellow)
        const hairMat = new THREE.MeshStandardMaterial({ color: 0xFFEB3B, roughness: 0.4 }); // Bright Yellow
        const hairGroup = new THREE.Group();
        headGroup.add(hairGroup);
        
        const backHairGeo = new THREE.SphereGeometry(0.32, 16, 16, 0, Math.PI * 2, 0, Math.PI/1.8);
        const backHair = new THREE.Mesh(backHairGeo, hairMat);
        backHair.rotation.x = Math.PI;
        backHair.position.set(0, 0.05, -0.05);
        hairGroup.add(backHair);

        const lockGeo = new THREE.CapsuleGeometry(0.08, 0.5, 4, 8);
        const leftLock = new THREE.Mesh(lockGeo, hairMat);
        leftLock.position.set(-0.3, -0.15, 0.1);
        leftLock.rotation.z = 0.2;
        hairGroup.add(leftLock);
        
        const rightLock = new THREE.Mesh(lockGeo, hairMat);
        rightLock.position.set(0.3, -0.15, 0.1);
        rightLock.rotation.z = -0.2;
        hairGroup.add(rightLock);

        // Flowing back hair strands
        const strandGeo = new THREE.ConeGeometry(0.12, 0.7, 8);
        for(let i=0; i<3; i++) {
            const strand = new THREE.Mesh(strandGeo, hairMat);
            strand.position.set((i-1)*0.2, -0.3, -0.25);
            strand.rotation.x = -0.8; // Flowing backwards
            strand.rotation.z = (i-1)*0.3;
            hairGroup.add(strand);
        }

        // Eyes (Sharp Cat-eyes)
        const eyeGeo = new THREE.SphereGeometry(0.06, 16, 16);
        const leftEye = new THREE.Mesh(eyeGeo, blackMat);
        leftEye.position.set(-0.1, 0.05, 0.24);
        leftEye.scale.set(1, 0.6, 0.5);
        leftEye.rotation.z = 0.2;
        headGroup.add(leftEye);
        
        const rightEye = new THREE.Mesh(eyeGeo, blackMat);
        rightEye.position.set(0.1, 0.05, 0.24);
        rightEye.scale.set(1, 0.6, 0.5);
        rightEye.rotation.z = -0.2;
        headGroup.add(rightEye);

        // Makeup
        const makeupGeo = new THREE.PlaneGeometry(0.12, 0.03);
        const leftMakeup = new THREE.Mesh(makeupGeo, blackMat);
        leftMakeup.position.set(-0.16, 0.08, 0.22);
        leftMakeup.rotation.set(0, -0.5, 0.3);
        headGroup.add(leftMakeup);
        const rightMakeup = new THREE.Mesh(makeupGeo, blackMat);
        rightMakeup.position.set(0.16, 0.08, 0.22);
        rightMakeup.rotation.set(0, 0.5, -0.3);
        headGroup.add(rightMakeup);

        // 3. Crown / Headdress (Nemes style)
        const crownGroup = new THREE.Group();
        headGroup.add(crownGroup);

        // Main gold helmet shape
        const helmetGeo = new THREE.SphereGeometry(0.3, 32, 32, 0, Math.PI * 2, 0, Math.PI/2.5);
        const helmet = new THREE.Mesh(helmetGeo, goldMat);
        helmet.rotation.x = Math.PI;
        helmet.position.y = 0.1;
        crownGroup.add(helmet);

        // Side flaps
        const flapGeo = new THREE.BoxGeometry(0.15, 0.6, 0.05);
        const leftFlap = new THREE.Mesh(flapGeo, goldMat);
        leftFlap.position.set(-0.28, -0.1, 0.1);
        leftFlap.rotation.z = 0.1;
        leftFlap.rotation.y = 0.2;
        crownGroup.add(leftFlap);

        const rightFlap = new THREE.Mesh(flapGeo, goldMat);
        rightFlap.position.set(0.28, -0.1, 0.1);
        rightFlap.rotation.z = -0.1;
        rightFlap.rotation.y = -0.2;
        crownGroup.add(rightFlap);

        // Crown Spikes (Sun rays)
        for(let i=0; i<7; i++) {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.25, 4), goldMat);
            const angle = (i - 3) * 0.3;
            spike.position.set(Math.sin(angle)*0.25, 0.3, Math.cos(angle)*0.25);
            spike.rotation.x = -0.2;
            spike.rotation.z = -angle;
            crownGroup.add(spike);
        }
        
        // Forehead Gem (Yellow Triangle)
        const crownGemGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 3);
        const crownGem = new THREE.Mesh(crownGemGeo, yellowGemMat);
        crownGem.rotation.x = Math.PI / 2;
        crownGem.rotation.z = 0; // Upright triangle (Flipped)
        crownGem.position.set(0, 0.15, 0.28);
        crownGroup.add(crownGem);

        // 4. Wings (Bird-like Feathers)
        const wingGroup = new THREE.Group();
        wingGroup.position.set(0, 0.6, -0.2);
        modelGroup.add(wingGroup);

        const createFeather = (scale) => {
            const geo = new THREE.ConeGeometry(0.15, 0.8, 4); // Larger base
            geo.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 0.1)); // Flatten
            const mesh = new THREE.Mesh(geo, goldMat);
            mesh.scale.setScalar(scale);
            return mesh;
        };

        const createBirdWing = (isLeft) => {
            const wing = new THREE.Group();
            const dir = isLeft ? 1 : -1;
            
            // Primary Feathers
            for(let i=0; i<6; i++) {
                const feather = createFeather(1.2 + i*0.15); // Bigger scale
                feather.position.set(dir * (0.2 + i*0.2), 0.2 + i*0.1, 0);
                feather.rotation.z = dir * (Math.PI / 2 - 0.5 + i*0.15);
                wing.add(feather);
            }
            // Inner Feathers
             for(let i=0; i<5; i++) {
                const feather = createFeather(0.9);
                feather.material = darkGoldMat;
                feather.position.set(dir * (0.2 + i*0.15), 0.05 + i*0.05, 0.05);
                feather.rotation.z = dir * (Math.PI / 2 - 0.5 + i*0.15);
                wing.add(feather);
            }

            return wing;
        };

        const rightWing = createBirdWing(true);
        wingGroup.add(rightWing);
        const leftWing = createBirdWing(false);
        wingGroup.add(leftWing);
        wings = { right: rightWing, left: leftWing };

        // 5. Floating Halo (Back Ring)
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.04, 8, 64), goldMat);
        halo.position.set(0, 0.8, -0.4);
        modelGroup.add(halo);

        // 6. Arms
        const armGeo = new THREE.CapsuleGeometry(0.06, 0.35, 4, 8);
        const leftArm = new THREE.Mesh(armGeo, skinMat);
        leftArm.position.set(-0.3, 0.6, 0);
        leftArm.rotation.z = 0.5;
        modelGroup.add(leftArm);

        const rightArm = new THREE.Mesh(armGeo, skinMat);
        rightArm.position.set(0.3, 0.6, 0);
        rightArm.rotation.z = -0.5;
        rightArm.rotation.x = 0.5; // Holding spear forward
        modelGroup.add(rightArm);

        // 7. Weapon (Divine Spear)
        staffPivot = new THREE.Group();
        modelGroup.add(staffPivot);
        staffPivot.position.set(0.4, 0.6, 0.3);

        const spearGroup = new THREE.Group();
        
        // Shaft
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), darkGoldMat);
        spearGroup.add(shaft);
        
        // Head
        const headBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.4, 6), goldMat);
        headBase.position.y = 1.0;
        spearGroup.add(headBase);
        
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.8, 4), gemMat);
        blade.position.y = 1.5;
        blade.scale.z = 0.1; // Flattened blade
        spearGroup.add(blade);

        // Floating bits around spear
        const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 16), goldMat);
        ring1.position.y = 1.0;
        ring1.rotation.x = Math.PI / 2;
        spearGroup.add(ring1);

        spearGroup.rotation.x = Math.PI / 6; // Pointing forward
        staffPivot.add(spearGroup);

        projectileSpawnPoint = new THREE.Group();
        projectileSpawnPoint.position.set(0, 1.8, 0);
        spearGroup.add(projectileSpawnPoint);

    } else if (type === 'snowsugar') {
        const modelGroup = new THREE.Group();
        mesh.add(modelGroup);
        
        const blueMat = new THREE.MeshStandardMaterial({ color: 0x87CEFA });
        const darkBlueMat = new THREE.MeshStandardMaterial({ color: 0x4682B4 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xFFE4C4 });

        const headGeo = new THREE.SphereGeometry(0.3, 32, 32);
        const head = new THREE.Mesh(headGeo, skinMat);
        head.position.y = 0.9;
        head.castShadow = true;
        modelGroup.add(head);

        const hat = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 32), blueMat);
        hat.position.y = 1.2;
        hat.castShadow = true;
        modelGroup.add(hat);
        const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.05, 8, 32), whiteMat);
        hatRim.rotation.x = Math.PI / 2;
        hatRim.position.y = 0.95;
        modelGroup.add(hatRim);
        const hatBall = new THREE.Mesh(new THREE.SphereGeometry(0.08), whiteMat);
        hatBall.position.y = 1.5;
        modelGroup.add(hatBall);

        const eyeGeo = new THREE.SphereGeometry(0.04, 16, 16);
        const leftEye = new THREE.Mesh(eyeGeo, darkBlueMat);
        leftEye.position.set(-0.08, 0.95, 0.25);
        modelGroup.add(leftEye);
        const rightEye = new THREE.Mesh(eyeGeo, darkBlueMat);
        rightEye.position.set(0.08, 0.95, 0.25);
        modelGroup.add(rightEye);

        const bodyGeo = new THREE.ConeGeometry(0.35, 0.7, 32);
        const body = new THREE.Mesh(bodyGeo, blueMat);
        body.position.y = 0.35;
        body.castShadow = true;
        modelGroup.add(body);

        const armGeo = new THREE.CapsuleGeometry(0.07, 0.3, 4, 8);
        const leftArm = new THREE.Mesh(armGeo, blueMat);
        leftArm.position.set(-0.25, 0.5, 0);
        leftArm.rotation.z = Math.PI / 3;
        modelGroup.add(leftArm);
        const rightArm = new THREE.Mesh(armGeo, blueMat);
        rightArm.position.set(0.25, 0.5, 0);
        rightArm.rotation.z = -Math.PI / 3;
        modelGroup.add(rightArm);

        staffPivot = new THREE.Group();
        modelGroup.add(staffPivot);
        staffPivot.position.set(0.4, 0.4, 0.2);
        
        const staffStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), whiteMat);
        staffStick.position.y = 0.3;
        staffPivot.add(staffStick);

        const snowflake = new THREE.Group();
        snowflake.position.set(0, 0.8, 0);
        staffPivot.add(snowflake);

        projectileSpawnPoint = new THREE.Group();
        projectileSpawnPoint.position.set(0, 0.8, 0);
        staffPivot.add(projectileSpawnPoint);
        
        const flakeGeo = new THREE.BoxGeometry(0.3, 0.03, 0.03);
        const flakeMat = new THREE.MeshStandardMaterial({ color: 0xE0FFFF, emissive: 0x00FFFF, emissiveIntensity: 0.2 });
        const flake1 = new THREE.Mesh(flakeGeo, flakeMat);
        snowflake.add(flake1);
        const flake2 = new THREE.Mesh(flakeGeo, flakeMat);
        flake2.rotation.z = Math.PI / 3;
        snowflake.add(flake2);
        const flake3 = new THREE.Mesh(flakeGeo, flakeMat);
        flake3.rotation.z = -Math.PI / 3;
        snowflake.add(flake3);

        snowKing = new THREE.Group();
        snowKing.position.set(0.7, 0, 0.7);
        mesh.add(snowKing);

        const kingBodyGeo = new THREE.SphereGeometry(0.4, 16, 16);
        const kingBody = new THREE.Mesh(kingBodyGeo, whiteMat);
        kingBody.position.y = 0.4;
        kingBody.castShadow = true;
        snowKing.add(kingBody);

        const kingHeadGeo = new THREE.SphereGeometry(0.25, 16, 16);
        const kingHead = new THREE.Mesh(kingHeadGeo, whiteMat);
        kingHead.position.y = 0.85;
        kingHead.castShadow = true;
        snowKing.add(kingHead);

        const crownGeo = new THREE.CylinderGeometry(0.15, 0.1, 0.2, 8);
        const crownMat = new THREE.MeshStandardMaterial({ color: 0xFFD700, roughness: 0.3, metalness: 0.8 });
        const crown = new THREE.Mesh(crownGeo, crownMat);
        crown.position.y = 1.1;
        crown.castShadow = true;
        snowKing.add(crown);

        const kEyeGeo = new THREE.SphereGeometry(0.04, 8, 8);
        const kEyeMat = new THREE.MeshStandardMaterial({ color: 0x00008B, emissive: 0x00008B, emissiveIntensity: 0.5 });
        
        const kLeftEye = new THREE.Mesh(kEyeGeo, kEyeMat);
        kLeftEye.position.set(-0.08, 0.9, 0.2);
        snowKing.add(kLeftEye);
        
        const kRightEye = new THREE.Mesh(kEyeGeo, kEyeMat);
        kRightEye.position.set(0.08, 0.9, 0.2);
        snowKing.add(kRightEye);

        const browGeo = new THREE.BoxGeometry(0.1, 0.02, 0.02);
        const browMat = new THREE.MeshStandardMaterial({ color: 0x00008B });
        
        const leftBrow = new THREE.Mesh(browGeo, browMat);
        leftBrow.position.set(-0.08, 0.95, 0.22);
        leftBrow.rotation.z = -0.4;
        snowKing.add(leftBrow);

        const rightBrow = new THREE.Mesh(browGeo, browMat);
        rightBrow.position.set(0.08, 0.95, 0.22);
        rightBrow.rotation.z = 0.4;
        snowKing.add(rightBrow);

        const kArmGeo = new THREE.CylinderGeometry(0.05, 0.03, 0.6);
        const kArmMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
        const kLeftArm = new THREE.Mesh(kArmGeo, kArmMat);
        kLeftArm.position.set(-0.35, 0.6, 0);
        kLeftArm.rotation.z = Math.PI / 3;
        kLeftArm.rotation.x = 0.5;
        snowKing.add(kLeftArm);
        const kRightArm = new THREE.Mesh(kArmGeo, kArmMat);
        kRightArm.position.set(0.35, 0.6, 0);
        kRightArm.rotation.z = -Math.PI / 3;
        kRightArm.rotation.x = 0.5;
        snowKing.add(kRightArm);

        const spikeGeo = new THREE.ConeGeometry(0.08, 0.3, 4);
        const spikeMat = new THREE.MeshStandardMaterial({ color: 0xADD8E6 });
        
        const spike1 = new THREE.Mesh(spikeGeo, spikeMat);
        spike1.position.set(0, 0.9, -0.2);
        spike1.rotation.x = -Math.PI / 4;
        snowKing.add(spike1);
        
        const spike2 = new THREE.Mesh(spikeGeo, spikeMat);
        spike2.position.set(-0.2, 0.5, -0.3);
        spike2.rotation.x = -Math.PI / 4;
        spike2.rotation.z = 0.5;
        snowKing.add(spike2);
        
        const spike3 = new THREE.Mesh(spikeGeo, spikeMat);
        spike3.position.set(0.2, 0.5, -0.3);
        spike3.rotation.x = -Math.PI / 4;
        spike3.rotation.z = -0.5;
        snowKing.add(spike3);

    } else if (type === 'jellyfarm') {
        const farmGroup = new THREE.Group();
        mesh.add(farmGroup);
        
        const baseGeo = new THREE.BoxGeometry(1.2, 0.1, 1.2);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x5D4037 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.receiveShadow = true;
        base.position.y = 0.05;
        farmGroup.add(base);

        const houseGroup = new THREE.Group();
        houseGroup.position.set(-0.3, 0.3, -0.3);
        farmGroup.add(houseGroup);
        
        const walls = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0xF5DEB3 }));
        walls.castShadow = true;
        houseGroup.add(walls);
        
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0xA52A2A }));
        roof.castShadow = true;
        roof.position.y = 0.4;
        roof.rotation.y = Math.PI / 4;
        houseGroup.add(roof);

        const door = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.25, 0.02), new THREE.MeshStandardMaterial({ color: 0x3E2723 }));
        door.position.set(0, -0.125, 0.26);
        houseGroup.add(door);

        const fenceMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });
        const postGeo = new THREE.BoxGeometry(0.05, 0.3, 0.05);
        const railGeo = new THREE.BoxGeometry(0.03, 0.03, 1.1);
        
        const positions = [
            [0.55, 0.55], [0.55, -0.55], [-0.55, 0.55], [-0.55, -0.55],
            [0, 0.55], [0, -0.55], [0.55, 0], [-0.55, 0]
        ];
        positions.forEach(pos => {
            const post = new THREE.Mesh(postGeo, fenceMat);
            post.castShadow = true;
            post.position.set(pos[0], 0.2, pos[1]);
            farmGroup.add(post);
        });

        const rail1 = new THREE.Mesh(railGeo, fenceMat);
        rail1.position.set(0.55, 0.25, 0);
        rail1.rotation.y = Math.PI / 2;
        farmGroup.add(rail1);
        const rail2 = new THREE.Mesh(railGeo, fenceMat);
        rail2.position.set(-0.55, 0.25, 0);
        rail2.rotation.y = Math.PI / 2;
        farmGroup.add(rail2);
        const rail3 = new THREE.Mesh(railGeo, fenceMat);
        rail3.position.set(0, 0.25, 0.55);
        farmGroup.add(rail3);
        const rail4 = new THREE.Mesh(railGeo, fenceMat);
        rail4.position.set(0, 0.25, -0.55);
        farmGroup.add(rail4);

        const jellyGeo = new THREE.SphereGeometry(0.1, 16, 16);
        const jellyMat = new THREE.MeshStandardMaterial({ color: 0xFFFF00, emissive: 0x333300 });
        
        const jellyPos = [
            [0.2, 0.2], [0.2, 0.4], [0.4, 0.2], [0.4, 0.4],
            [0.2, -0.2], [0.4, -0.2]
        ];
        
        jellyPos.forEach(pos => {
            const jellyMesh = new THREE.Mesh(jellyGeo, jellyMat);
            jellyMesh.castShadow = true;
            jellyMesh.position.set(pos[0], 0.1, pos[1]);
            
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2), new THREE.MeshStandardMaterial({color: 0x00AA00}));
            stem.position.y = -0.1;
            jellyMesh.add(stem);

            farmGroup.add(jellyMesh);
        });
    }

    return { mesh, staffPivot, snowKing, projectileSpawnPoint, wings };
}

class Tower {
    constructor(position, type) {
        const isJellyFarm = type === 'jellyfarm';
        
        const visuals = createTowerVisuals(type);
        this.mesh = visuals.mesh;
        this.staffPivot = visuals.staffPivot;
        this.snowKing = visuals.snowKing;
        this.projectileSpawnPoint = visuals.projectileSpawnPoint;
        this.wings = visuals.wings;
        
        this.mesh.userData.tower = this; // Raycasting을 위해 타워 객체 참조 저장
        this.mesh.position.copy(position);
        this.mesh.userData.initialY = position.y; // Store initial Y for floating animation
        this.baseScale = 1.0; // 기본 크기 저장
        scene.add(this.mesh);

        this.type = type;
        this.isAttacking = false;
        this.attackTimer = 0;
        
        // 스탯 초기화
        this.level = 1;
        this.damage = 1;
        this.upgradeCost = 50;
        this.totalCost = jellyCosts[type]; // 총 비용 추적

        if (isJellyFarm) {
            this.jellyTimer = 0;
            this.jellyRate = 2; // 10초마다 2젤리
            this.productionInterval = 10; // 10초 주기
        } else {
            this.range = 5;
            this.fireRate = 1; // shots per second
            this.fireCooldown = 0;
            this.target = null;
            
            // 유닛별 능력치 설정
            if (type === 'strawberry') {
                this.range = 2; // 근접 공격 사거리
                this.fireRate = 1.5; // 빠른 공격
                this.damage = 5; // 매우 높은 데미지 (근접)
            } else if (type === 'snowsugar') {
                this.range = 6; // 긴 사거리
                this.fireRate = 0.8;
                this.slowAmount = 0.5; // 50% slow
                
                // 스노우 킹 스탯
                this.kingRange = 4;
                this.kingDamage = 2;
                this.kingFireRate = 1.0;
                this.kingCooldown = 0;
            } else if (type === 'goldencheese') {
                this.range = 15; // 맵 전체 커버
                this.fireRate = 3; // 매우 빠름
                this.damage = 500; // 압도적인 데미지
            }
        }
    }

    upgrade() {
        if (jelly >= this.upgradeCost) {
            jelly -= this.upgradeCost;
            jellyCountElement.innerText = `젤리: ${Math.floor(jelly)}`;

            this.level++;
            this.totalCost += this.upgradeCost; // 업그레이드 비용 추가
            this.upgradeCost = Math.floor(this.upgradeCost * 1.5); // 비용 증가

            if (this.type === 'jellyfarm') {
                this.jellyRate += 2; // 생산량 증가

                // 젤리 농장 시각적 업그레이드 (지붕 색상 변경 및 젤리 발광)
                this.mesh.traverse((child) => {
                    if (child.isMesh) {
                        // 지붕 (ConeGeometry) 색상 변경
                        if (child.geometry.type === 'ConeGeometry') {
                            const colors = [0xA52A2A, 0xFF4500, 0x9400D3, 0xFFD700, 0x00FFFF]; // 갈색 -> 주황 -> 보라 -> 골드 -> 다이아
                            const idx = Math.min(this.level - 1, colors.length - 1);
                            child.material.color.setHex(colors[idx]);
                            child.material.emissive.setHex(colors[idx]);
                            child.material.emissiveIntensity = (this.level - 1) * 0.2;
                        }
                        // 젤리 (SphereGeometry, 노란색) 발광 효과 강화
                        if (child.geometry.type === 'SphereGeometry' && child.material.color.getHex() === 0xFFFF00) {
                            child.material.emissiveIntensity = 0.5 + (this.level * 0.5);
                        }
                    }
                });
            } else if (this.type === 'goldencheese') {
                this.damage += 100; // 폭발적인 성장
                this.range += 1;
                this.fireRate += 0.5;
            } else {
                this.damage += 1; // 데미지 증가
                this.range += 0.5; // 사거리 증가
                this.fireRate += 0.2; // 공격 속도 약간 증가
                if (this.snowKing) {
                    this.kingDamage += 1; // 스노우 킹도 강해짐
                    this.kingFireRate += 0.1;
                }
            }

            // 레벨업 시각 효과 (크기 증가 및 파티클)
            this.baseScale *= 1.1;
            this.mesh.scale.multiplyScalar(1.1);
            createExplosion(this.mesh.position, 0xffff00); // 노란색 파티클 효과

            return true;
        }
        return false;
    }

    update(delta) {
        // 대기 상태일 때 숨쉬기 애니메이션 (크기 조절)
        const breathe = this.baseScale + Math.sin(clock.getElapsedTime() * 5) * 0.02;
        this.mesh.scale.set(breathe, breathe, breathe);

        // 골드치즈맛 쿠키 황금 아우라 효과
        if (this.type === 'goldencheese') {
            // 둥실둥실 비행 효과
            if (this.mesh.userData.initialY !== undefined) {
                this.mesh.position.y = this.mesh.userData.initialY + Math.sin(clock.getElapsedTime() * 2) * 0.2;
            }
            
            // 날개짓 애니메이션
            if (this.wings) {
                const flapSpeed = 5;
                const flapAngle = Math.sin(clock.getElapsedTime() * flapSpeed) * 0.2;
                this.wings.right.rotation.z = flapAngle;
                this.wings.left.rotation.z = -flapAngle;
            }
            
            if (Math.random() < 0.3) {
                createGoldenDust(this.mesh.position);
            }
            
            if (Math.random() < 0.2) {
                createDigitalData(this.mesh.position);
            }
        }

        if (this.type === 'jellyfarm') {
            this.jellyTimer += delta;
            if (this.jellyTimer >= this.productionInterval) {
                this.jellyTimer = 0;
                jelly += this.jellyRate;
                jellyCountElement.innerText = `젤리: ${Math.floor(jelly)}`;
                createFloatingText(this.mesh.position, this.jellyRate);
            }
        } else if (this.type === 'snowsugar') {
            // 눈설탕맛 쿠키 본체 로직
            this.updateMainTower(delta);
            // 스노우 킹 로직
            this.updateSnowKing(delta);
        } else {
            this.fireCooldown -= delta;

            if (!this.target || this.target.mesh.position.distanceTo(this.mesh.position) > this.range || this.target.health <= 0) {
                this.findTarget();
            }

            if (this.target) {
                const targetPos = this.target.mesh.position.clone();
                targetPos.y = this.mesh.position.y;
                this.mesh.lookAt(targetPos);
            }

            if (this.target && this.fireCooldown <= 0) {
                this.shoot();
                this.fireCooldown = 1 / this.fireRate;
            }
        }

        // 공격 애니메이션 처리 (모든 유닛 공통)
        if (this.isAttacking && this.staffPivot) {
            this.attackTimer += delta;
            const duration = 0.3; // 애니메이션 지속 시간 (초)
            
            if (this.attackTimer < duration) {
                const progress = this.attackTimer / duration;
                
                // 역동적인 스윙: 준비(Windup) -> 타격(Smash) -> 복귀(Recovery)
                let rotY, rotZ, rotX;

                if (progress < 0.25) {
                    // Wind up (25%): 뒤로 젖히기
                    const t = progress / 0.25; 
                    const val = 1 - Math.pow(1 - t, 3); // Ease out cubic
                    rotY = val * 1.0;  
                    rotZ = -val * 0.5; 
                    rotX = -val * 0.3;
                } else {
                    // Swing & Recovery (75%)
                    const t = (progress - 0.25) / 0.75; 
                    
                    if (t < 0.3) {
                        // Strike! (빠르게 내려치기)
                        const swingT = t / 0.3;
                        rotY = 1.0 - (swingT * 3.5); // 1.0 -> -2.5 (크게 휘두름)
                        rotZ = -0.5 + (swingT * 2.0); // -0.5 -> 1.5 (내려찍기)
                        rotX = -0.3 + (swingT * 0.8);
                    } else {
                        // Return (천천히 복귀)
                        const returnT = (t - 0.3) / 0.7;
                        const val = 1 - returnT;
                        rotY = -2.5 * val;
                        rotZ = 1.5 * val;
                        rotX = 0.5 * val;
                    }
                }

                this.staffPivot.rotation.y = rotY;
                this.staffPivot.rotation.z = rotZ;
                this.staffPivot.rotation.x = rotX;
            } else {
                this.isAttacking = false;
                this.staffPivot.rotation.set(0, 0, 0);
            }
        }
    }
    
    // 일반 타워 업데이트 로직 분리
    updateMainTower(delta) {
        this.fireCooldown -= delta;

        if (!this.target || this.target.mesh.position.distanceTo(this.mesh.position) > this.range || this.target.health <= 0) {
            this.findTarget();
        }

        if (this.target) {
            const targetPos = this.target.mesh.position.clone();
            targetPos.y = this.mesh.position.y;
            this.mesh.lookAt(targetPos);
        }

        if (this.target && this.fireCooldown <= 0) {
            this.shoot();
            this.fireCooldown = 1 / this.fireRate;
        }
    }

    // 스노우 킹 업데이트 로직
    updateSnowKing(delta) {
        if (!this.snowKing) return;

        // 스노우 킹 애니메이션 (둥실둥실)
        this.snowKing.position.y = Math.sin(clock.getElapsedTime() * 3) * 0.1;

        this.kingCooldown -= delta;

        // 스노우 킹 타겟 찾기
        let kingTarget = null;
        let minDistance = this.kingRange;
        const kingWorldPos = new THREE.Vector3();
        this.snowKing.getWorldPosition(kingWorldPos);

        for (const balloon of balloons) {
            const distance = balloon.mesh.position.distanceTo(kingWorldPos);
            if (distance < minDistance) {
                minDistance = distance;
                kingTarget = balloon;
            }
        }

        if (kingTarget && this.kingCooldown <= 0) {
            // 스노우 킹 공격 (눈덩이 발사)
            projectiles.push(new Projectile(kingWorldPos, kingTarget, 0, this.kingDamage, 'ice_spike')); // 거대 얼음 스파이크
            this.kingCooldown = 1 / this.kingFireRate;
            
            // 스노우 킹이 적을 바라봄
            this.snowKing.lookAt(kingTarget.mesh.position);
        }
    }

    findTarget() {
        let closestBalloon = null;
        let minDistance = this.range;

        for (const balloon of balloons) {
            const distance = balloon.mesh.position.distanceTo(this.mesh.position);
            if (distance < minDistance) {
                minDistance = distance;
                closestBalloon = balloon;
            }
        }
        this.target = closestBalloon;
    }

    shoot() {
        if (this.type === 'strawberry') {
            // 근접 공격 (투사체 없음, 즉시 타격)
            if (this.target && this.target.active) {
                createExplosion(this.target.mesh.position, 0xFF69B4); // 타격 이펙트
                playExplosionSound(); // 타격음
                
                const popped = this.target.takeDamage(this.damage);
                if (popped) {
                    const balloonIndex = balloons.indexOf(this.target);
                    if (balloonIndex > -1) {
                        createExplosion(balloons[balloonIndex].mesh.position, balloons[balloonIndex].type === 'fast' ? 0xffa500 : 0xff0000);
                        scene.remove(balloons[balloonIndex].mesh);
                        balloons.splice(balloonIndex, 1);
                    }
                }
            }
        } else {
            // 원거리 공격
            const projType = this.type === 'goldencheese' ? 'gold_lightning' : 'normal';
            
            const startPos = new THREE.Vector3();
            if (this.projectileSpawnPoint) {
                this.projectileSpawnPoint.getWorldPosition(startPos);
            } else {
                startPos.copy(this.mesh.position);
                startPos.y += 0.5;
            }

            projectiles.push(new Projectile(startPos, this.target, this.type === 'snowsugar' ? this.slowAmount : 0, this.damage, projType));
            playShootSound();

            if (this.type === 'goldencheese') {
                createAncientRunes(this.mesh.position);
                if (this.target) {
                    createLightningStrike(this.target.mesh.position);
                }
            }
        }
        
        this.isAttacking = true;
        this.attackTimer = 0;
        createShockwave(this.mesh.position);
    }
}

class Projectile {
    constructor(startPosition, target, slowAmount = 0, damage = 1, type = 'normal') {
        this.type = type;
        let geometry, material;

        if (type === 'ice_spike') {
            // 거대한 얼음 스파이크 (Cone)
            geometry = new THREE.ConeGeometry(0.15, 0.8, 8);
            geometry.rotateX(Math.PI / 2); // Z축 방향으로 회전하여 날아가는 방향과 일치시킴
            material = new THREE.MeshStandardMaterial({ 
                color: 0xE0FFFF, 
                emissive: 0x00FFFF, 
                emissiveIntensity: 0.5,
                roughness: 0.1
            });
        } else if (type === 'gold_lightning') {
            // 황금 번개 (Golden Lightning)
            const points = [];
            const segmentCount = 6;
            const len = 1.5;
            points.push(new THREE.Vector3(0, 0, 0));
            for(let i=1; i<segmentCount; i++) {
                points.push(new THREE.Vector3((Math.random()-0.5)*0.4, (Math.random()-0.5)*0.4, (i/segmentCount)*len));
            }
            points.push(new THREE.Vector3(0, 0, len));
            
            const curve = new THREE.CatmullRomCurve3(points);
            geometry = new THREE.TubeGeometry(curve, 8, 0.05, 6, false);
            
            material = new THREE.MeshStandardMaterial({ 
                color: 0xFFD700, 
                emissive: 0xFFD700, 
                emissiveIntensity: 2.0 
            });
        } else {
            geometry = new THREE.SphereGeometry(0.2, 8, 8);
            material = new THREE.MeshStandardMaterial({ color: slowAmount > 0 ? 0x00ffff : 0x0000ff });
        }

        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.position.copy(startPosition);
        // 관통형(골드치즈)일 경우 높이를 적들의 높이(0.5)로 고정하여 수평 발사
        if (type === 'gold_lightning') {
            this.mesh.position.y = 0.5;
        }
        scene.add(this.mesh);
        
        this.target = target;
        this.slowAmount = slowAmount;
        this.damage = damage;

        // 관통 속성 (골드치즈 창)
        this.isPiercing = (type === 'gold_lightning');
        this.hitTargets = []; // 관통한 적 목록
        this.lifeTime = 2.0; // 수명
        if (this.isPiercing && target) {
            // 타겟 방향으로 수평 발사
            const targetPos = target.mesh.position.clone();
            targetPos.y = 0.5; // 타겟 높이 고정
            const startPos = this.mesh.position.clone();
            this.direction = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
            this.mesh.lookAt(this.mesh.position.clone().add(this.direction));
        }
    }

    update(delta) {
        if (this.isPiercing) {
            // 관통형은 타겟 유무와 상관없이 직진
            if (this.direction) {
                this.mesh.position.add(this.direction.clone().multiplyScalar(projectileSpeed * 2.0 * delta));
            }
            
            // 번개 회전 효과
            if (this.type === 'gold_lightning') {
                this.mesh.rotation.z += 15 * delta;
            }
            this.lifeTime -= delta;
            return;
        }

        if (!this.target || !this.target.active || this.target.health <= 0) {
            this.target = null; // Invalidate projectile if target is gone
            return;
        }

        const direction = new THREE.Vector3().subVectors(this.target.mesh.position, this.mesh.position).normalize();
        this.mesh.position.add(direction.multiplyScalar(projectileSpeed * delta));

        // 스파이크는 타겟을 바라보도록 회전
        if (this.type === 'ice_spike') {
            this.mesh.lookAt(this.target.mesh.position);
        }
    }
}


const clock = new THREE.Clock();
const balloons = [];
const balloonSpeed = 1;

class Balloon {
    constructor(health, type = 'normal') {
        // 젤리곰 모델링 (그룹)
        let color = 0xff0000;
        let speed = balloonSpeed;

        if (type === 'fast') {
            color = 0xffa500; // Orange
            speed = balloonSpeed * 1.5;
        }

        this.mesh = new THREE.Group();
        const material = new THREE.MeshStandardMaterial({ color: color });

        // 머리
        const headGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const head = new THREE.Mesh(headGeo, material);
        head.position.y = 0.6;
        head.castShadow = true;
        this.mesh.add(head);

        // 눈 (추가)
        const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x000000 });
        
        this.leftEye = new THREE.Mesh(eyeGeo, eyeMat.clone());
        this.leftEye.position.set(-0.12, 0.65, 0.25);
        this.mesh.add(this.leftEye);

        this.rightEye = new THREE.Mesh(eyeGeo, eyeMat.clone());
        this.rightEye.position.set(0.12, 0.65, 0.25);
        this.mesh.add(this.rightEye);

        // 귀
        const earGeo = new THREE.SphereGeometry(0.1, 8, 8);
        const leftEar = new THREE.Mesh(earGeo, material);
        leftEar.position.set(-0.2, 0.85, 0);
        this.mesh.add(leftEar);
        const rightEar = new THREE.Mesh(earGeo, material);
        rightEar.position.set(0.2, 0.85, 0);
        this.mesh.add(rightEar);

        // 몸통
        const bodyGeo = new THREE.CapsuleGeometry(0.25, 0.4, 4, 8);
        const body = new THREE.Mesh(bodyGeo, material);
        body.position.y = 0.2;
        body.castShadow = true;
        this.mesh.add(body);

        // 팔다리 (애니메이션을 위해 멤버 변수로 저장)
        const limbGeo = new THREE.CapsuleGeometry(0.08, 0.25, 4, 8);
        
        this.leftArm = new THREE.Mesh(limbGeo, material);
        this.leftArm.position.set(-0.3, 0.3, 0);
        this.mesh.add(this.leftArm);

        this.rightArm = new THREE.Mesh(limbGeo, material);
        this.rightArm.position.set(0.3, 0.3, 0);
        this.mesh.add(this.rightArm);

        this.leftLeg = new THREE.Mesh(limbGeo, material);
        this.leftLeg.position.set(-0.15, -0.1, 0);
        this.mesh.add(this.leftLeg);

        this.rightLeg = new THREE.Mesh(limbGeo, material);
        this.rightLeg.position.set(0.15, -0.1, 0);
        this.mesh.add(this.rightLeg);

        this.mesh.position.set(-10, 0.5, 0);
        scene.add(this.mesh);
        this.path = path;
        this.distance = 0;
        this.health = health;
        this.baseSpeed = speed;
        this.speed = speed;
        this.isSlowed = false;
        this.slowTimer = 0;
        this.type = type;
        this.active = true; // 활성 상태 플래그 추가
    }

    update(delta) {
        // 걷기 애니메이션 (팔다리 교차 회전)
        const walkSpeed = 10;
        const angle = Math.sin(clock.getElapsedTime() * walkSpeed) * 0.5;
        
        this.leftArm.rotation.x = angle;
        this.rightArm.rotation.x = -angle;
        this.leftLeg.rotation.x = -angle;
        this.rightLeg.rotation.x = angle;

        // 밤이면 눈이 붉게 빛남
        if (isNight) {
            const red = 0xff0000;
            this.leftEye.material.color.setHex(red);
            this.leftEye.material.emissive.setHex(red);
            this.leftEye.material.emissiveIntensity = 1;
            
            this.rightEye.material.color.setHex(red);
            this.rightEye.material.emissive.setHex(red);
            this.rightEye.material.emissiveIntensity = 1;
        } else {
            const black = 0x000000;
            this.leftEye.material.color.setHex(black);
            this.leftEye.material.emissive.setHex(black);
            this.leftEye.material.emissiveIntensity = 0;
            
            this.rightEye.material.color.setHex(black);
            this.rightEye.material.emissive.setHex(black);
            this.rightEye.material.emissiveIntensity = 0;
        }

        if (this.isSlowed) {
            this.slowTimer -= delta;
            if (this.slowTimer <= 0) {
                this.isSlowed = false;
                this.speed = this.baseSpeed;
                this.updateColor(this.type === 'fast' ? 0xffa500 : 0xff0000);
            }
        }

        // 밤에는 속도 1.5배 증가
        const currentSpeed = this.speed * (isNight ? 1.5 : 1.0);
        this.distance += currentSpeed * delta;
        
        const position = this.path.getPointAt(this.distance / 20); // 20 is the length of the path
        if (position) {
            // 2D Path의 좌표를 3D 월드 좌표로 변환 (y -> z)
            this.mesh.position.set(position.x, 0.5, position.y);
            
            // 진행 방향 바라보기
            const nextPos = this.path.getPointAt(Math.min((this.distance + 0.1) / 20, 1));
            if (nextPos) {
                this.mesh.lookAt(nextPos.x, 0.5, nextPos.y);
            }
        }
    }

    takeDamage(amount) {
        this.health -= amount;
        if (this.health <= 0) {
            this.active = false; // 죽으면 비활성화
            jelly += 5; // award jelly
            jellyCountElement.innerText = `젤리: ${Math.floor(jelly)}`;
            return true; // balloon is popped
        }
        return false;
    }

    applySlow(amount) {
        this.isSlowed = true;
        this.speed = this.baseSpeed * (1 - amount);
        this.slowTimer = 2; // slow duration of 2 seconds
        this.updateColor(0x00ffff);
    }

    updateColor(hexColor) {
        // 그룹 내 모든 메쉬의 색상 변경
        this.mesh.traverse((child) => {
            if (child.isMesh) {
                child.material.color.set(hexColor);
            }
        });
    }
}

function spawnBalloon(wave) {
    const type = Math.random() < 0.2 ? 'fast' : 'normal'; // 20% chance of a fast balloon
    balloons.push(new Balloon(wave, type)); // Balloon health increases with wave
}

let livesInfoElement;
let lives = 10;
let gameOver = false;

let gameOverUi;
let finalWaveElement;
let restartBtn;

// ... (rest of the UI event listeners)

function createExplosion(position, color) {
    for (let i = 0; i < 8; i++) {
        const geometry = new THREE.BoxGeometry(0.2, 0.2, 0.2);
        const material = new THREE.MeshStandardMaterial({ color: color });
        const particle = new THREE.Mesh(geometry, material);
        particle.position.copy(position);
        
        particle.userData.velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 4,
            (Math.random() * 2) + 2,
            (Math.random() - 0.5) * 4
        );
        particle.userData.life = 1.0;
        
        scene.add(particle);
        particles.push(particle);
    }
}

function createGoldenDust(position) {
    const geometry = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    const material = new THREE.MeshBasicMaterial({ color: 0xFFD700, transparent: true, opacity: 0.8 });
    const particle = new THREE.Mesh(geometry, material);
    
    const range = 0.8;
    particle.position.set(
        position.x + (Math.random() - 0.5) * range,
        position.y + Math.random() * 1.5,
        position.z + (Math.random() - 0.5) * range
    );
    
    particle.userData.velocity = new THREE.Vector3(0, 0.5 + Math.random() * 0.5, 0); // 위로 천천히 상승
    particle.userData.life = 0.8 + Math.random() * 0.5;
    particle.userData.gravity = false; // 중력 무시
    
    scene.add(particle);
    particles.push(particle);
}

function createAncientRunes(position) {
    const count = 5;
    const radius = 1.5;
    
    for (let i = 0; i < count; i++) {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur = 5;
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        const numPoints = 3 + Math.floor(Math.random() * 3);
        ctx.moveTo(10 + Math.random() * 44, 10 + Math.random() * 44);
        for(let j=0; j<numPoints; j++) {
            ctx.lineTo(10 + Math.random() * 44, 10 + Math.random() * 44);
        }
        ctx.stroke();
        
        if (Math.random() > 0.5) {
            ctx.beginPath();
            ctx.arc(32, 32, 25, 0, Math.PI * 2);
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.MeshBasicMaterial({ 
            map: texture, 
            transparent: true, 
            opacity: 1.0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        
        const geometry = new THREE.PlaneGeometry(0.8, 0.8);
        const rune = new THREE.Mesh(geometry, material);
        
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        rune.position.set(
            position.x + Math.cos(angle) * radius,
            position.y + 1.0 + Math.random() * 0.5,
            position.z + Math.sin(angle) * radius
        );
        
        rune.lookAt(position);
        rune.rotation.y += Math.PI; // Face outward
        
        rune.userData = {
            life: 1.0,
            floatSpeed: 0.5 + Math.random() * 0.5,
            rotSpeed: (Math.random() - 0.5) * 2
        };
        
        scene.add(rune);
        runes.push(rune);
    }
}

function createDigitalData(position) {
    const chars = "01";
    const char = chars[Math.floor(Math.random() * chars.length)];
    
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    
    ctx.font = 'bold 40px Courier New';
    ctx.fillStyle = '#FFD700';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#FFFF00';
    ctx.shadowBlur = 5;
    ctx.fillText(char, 32, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ 
        map: texture, 
        transparent: true, 
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    
    const sprite = new THREE.Sprite(material);
    const radius = 0.6 + Math.random() * 0.4;
    const angle = Math.random() * Math.PI * 2;
    
    sprite.position.set(
        position.x + Math.cos(angle) * radius,
        position.y + 0.5 + Math.random() * 0.5,
        position.z + Math.sin(angle) * radius
    );
    
    sprite.scale.set(0.2, 0.2, 0.2);
    
    sprite.userData = {
        velocity: new THREE.Vector3(0, 0.3 + Math.random() * 0.3, 0),
        life: 1.5
    };
    
    scene.add(sprite);
    holograms.push(sprite);
}

function createLightningStrike(position) {
    const startY = 20;
    const endY = position.y;
    const points = [];
    const segments = 12;
    
    // 하늘 위 시작점
    points.push(new THREE.Vector3(position.x, startY, position.z));
    
    // 중간 지점들 (지그재그 효과)
    for(let i=1; i<segments; i++) {
        const t = i / segments;
        const y = startY - (startY - endY) * t;
        const jitter = 0.8;
        points.push(new THREE.Vector3(
            position.x + (Math.random() - 0.5) * jitter,
            y,
            position.z + (Math.random() - 0.5) * jitter
        ));
    }
    
    // 목표 지점
    points.push(new THREE.Vector3(position.x, endY, position.z));
    
    const curve = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(curve, 12, 0.15, 8, false);
    const material = new THREE.MeshBasicMaterial({ 
        color: 0xFFD700,
        transparent: true,
        opacity: 1.0
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    
    const light = new THREE.PointLight(0xFFD700, 5, 15);
    light.position.set(position.x, position.y + 2, position.z);
    scene.add(light);

    lightnings.push({ mesh: mesh, light: light, life: 0.3 });
}

function createFloatingText(position, amount) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = 'Bold 80px Arial';
    ctx.fillStyle = '#FFD700'; // 황금색
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 8;
    ctx.strokeText(`+${amount}`, 128, 64);
    ctx.fillText(`+${amount}`, 128, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(position);
    sprite.position.y += 2; // 머리 위에서 시작
    sprite.scale.set(3, 1.5, 1);

    sprite.userData = {
        life: 1.0 // 1초 동안 표시
    };

    scene.add(sprite);
    floatingTexts.push(sprite);
}

function createShockwave(position) {
    const geometry = new THREE.RingGeometry(0.5, 0.7, 32);
    const material = new THREE.MeshBasicMaterial({ 
        color: 0xffffff, 
        transparent: true, 
        opacity: 0.8,
        side: THREE.DoubleSide 
    });
    const shockwave = new THREE.Mesh(geometry, material);
    shockwave.position.copy(position);
    shockwave.position.y = 0.1; // 바닥 바로 위
    shockwave.rotation.x = -Math.PI / 2;
    
    scene.add(shockwave);
    shockwaves.push(shockwave);
}

// Stars
let starMaterial;
function createStars() {
    const starCount = 1000;
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const randoms = [];

    for (let i = 0; i < starCount; i++) {
        const r = 100 + Math.random() * 100; // Distance from center
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.sin(phi) * Math.sin(theta);
        const z = r * Math.cos(phi);

        positions.push(x, y, z);
        randoms.push(Math.random());
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aRandom', new THREE.Float32BufferAttribute(randoms, 1));

    starMaterial = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uOpacity: { value: 0 }
        },
        vertexShader: `
            attribute float aRandom;
            varying float vRandom;
            void main() {
                vRandom = aRandom;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = (300.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform float uOpacity;
            varying float vRandom;
            void main() {
                if (uOpacity <= 0.0) discard;
                vec2 coord = gl_PointCoord - vec2(0.5);
                if(length(coord) > 0.5) discard;
                float twinkle = sin(uTime * 3.0 + vRandom * 10.0) * 0.5 + 0.5;
                gl_FragColor = vec4(1.0, 1.0, 1.0, uOpacity * twinkle);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });

    const stars = new THREE.Points(geometry, starMaterial);
    scene.add(stars);
}
createStars();

// Day/Night Cycle Variables
let dayTime = 0;
const dayDuration = 180; // 180 seconds for a full cycle
let isNight = false;
let ambienceTimer = 0;
let nextAmbienceTime = 2;

function updateDayNightCycle(delta) {
    dayTime += delta;
    const progress = (dayTime % dayDuration) / dayDuration;
    const angle = progress * Math.PI * 2; // 0 to 2PI

    // Sun movement: Circular path around Z axis
    // Start at Noon (Top)
    const radius = 20;
    const sunX = Math.cos(angle + Math.PI / 2) * radius; 
    const sunY = Math.sin(angle + Math.PI / 2) * radius;
    
    directionalLight.position.set(sunX, sunY, 10);
    
    // Moon movement: Opposite to the sun
    const moonX = Math.cos(angle - Math.PI / 2) * radius; 
    const moonY = Math.sin(angle - Math.PI / 2) * radius;
    moon.position.set(moonX, moonY, 10);
    
    // Determine time of day based on sun height (Y)
    const sunHeight = sunY;
    
    const dayColor = new THREE.Color(0x87ceeb);
    const nightColor = new THREE.Color(0x101020);
    const sunsetColor = new THREE.Color(0xff7744);
    
    let targetBgColor;
    let targetLightIntensity;
    let targetAmbientIntensity;
    let targetStarOpacity;

    if (sunHeight > 5) {
        // Day
        targetBgColor = dayColor;
        targetLightIntensity = 0.8;
        targetAmbientIntensity = 0.5;
        targetStarOpacity = 0.0;
        isNight = false;
    } else if (sunHeight < -5) {
        // Night
        targetBgColor = nightColor;
        targetLightIntensity = 0.0; // Sun is gone
        targetAmbientIntensity = 0.3; // Moonlight/Starlight
        targetStarOpacity = 1.0;
        isNight = true;
    } else {
        // Sunrise / Sunset
        targetBgColor = sunsetColor;
        targetLightIntensity = 0.4;
        targetAmbientIntensity = 0.4;
        targetStarOpacity = 0.5;
        isNight = false;
    }

    // Smooth transition
    scene.background.lerp(targetBgColor, delta * 1.0);
    if (scene.fog) scene.fog.color.copy(scene.background); // 안개 색상도 배경색과 동기화
    directionalLight.intensity = THREE.MathUtils.lerp(directionalLight.intensity, targetLightIntensity, delta * 1.0);
    ambientLight.intensity = THREE.MathUtils.lerp(ambientLight.intensity, targetAmbientIntensity, delta * 1.0);
    
    if (starMaterial) {
        starMaterial.uniforms.uOpacity.value = THREE.MathUtils.lerp(starMaterial.uniforms.uOpacity.value, targetStarOpacity, delta * 1.0);
    }
}

function animate() {
    if (gameOver) return;

    requestAnimationFrame(animate);
    controls.update(); // 컨트롤 업데이트
    const delta = clock.getDelta();

    updateDayNightCycle(delta);
    
    // Ambience Sound Logic
    ambienceTimer += delta;
    if (ambienceTimer >= nextAmbienceTime) {
        ambienceTimer = 0;
        if (isNight) {
            playCricketSound();
            nextAmbienceTime = 1 + Math.random() * 2;
        } else {
            playBirdSound();
            nextAmbienceTime = 3 + Math.random() * 5;
        }
    }

    if (starMaterial) {
        starMaterial.uniforms.uTime.value += delta;
    }

    for (const tower of towers) {
        tower.update(delta);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const text = floatingTexts[i];
        text.userData.life -= delta;
        if (text.userData.life <= 0) {
            scene.remove(text);
            floatingTexts.splice(i, 1);
        } else {
            text.position.y += delta * 2; // 위로 이동
            text.material.opacity = text.userData.life; // 점점 투명해짐
        }
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const wave = shockwaves[i];
        wave.scale.multiplyScalar(1.05); // 점점 커짐
        wave.material.opacity -= delta * 1.5; // 점점 사라짐
        
        if (wave.material.opacity <= 0) {
            scene.remove(wave);
            shockwaves.splice(i, 1);
        }
    }

    for (let i = runes.length - 1; i >= 0; i--) {
        const rune = runes[i];
        rune.userData.life -= delta;
        if (rune.userData.life <= 0) {
            scene.remove(rune);
            runes.splice(i, 1);
            if (rune.material.map) rune.material.map.dispose();
            rune.material.dispose();
            rune.geometry.dispose();
        } else {
            rune.position.y += rune.userData.floatSpeed * delta;
            rune.rotation.y += rune.userData.rotSpeed * delta;
            rune.material.opacity = rune.userData.life;
        }
    }

    for (let i = holograms.length - 1; i >= 0; i--) {
        const hologram = holograms[i];
        hologram.userData.life -= delta;
        if (hologram.userData.life <= 0) {
            scene.remove(hologram);
            holograms.splice(i, 1);
            if (hologram.material.map) hologram.material.map.dispose();
            hologram.material.dispose();
        } else {
            hologram.position.add(hologram.userData.velocity.clone().multiplyScalar(delta));
            hologram.material.opacity = hologram.userData.life;
        }
    }

    for (let i = lightnings.length - 1; i >= 0; i--) {
        const lightning = lightnings[i];
        lightning.life -= delta;
        if (lightning.life <= 0) {
            scene.remove(lightning.mesh);
            scene.remove(lightning.light);
            lightning.mesh.geometry.dispose();
            lightning.mesh.material.dispose();
            lightnings.splice(i, 1);
        } else {
            lightning.mesh.material.opacity = lightning.life / 0.3;
            lightning.light.intensity = (lightning.life / 0.3) * 5;
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.userData.life -= delta;
        if (particle.userData.life <= 0) {
            scene.remove(particle);
            particles.splice(i, 1);
        } else {
            if (particle.userData.gravity !== false) {
                particle.userData.velocity.y -= 10 * delta; // 중력 적용 (기본값)
            }
            particle.position.add(particle.userData.velocity.clone().multiplyScalar(delta));
            particle.rotation.x += delta;
            particle.rotation.y += delta;
            particle.scale.setScalar(particle.userData.life); // 점점 작아짐
        }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
        const projectile = projectiles[i];
        projectile.update(delta);

        // 관통형 투사체 처리 (골드치즈)
        if (projectile.isPiercing) {
            if (projectile.lifeTime <= 0) {
                scene.remove(projectile.mesh);
                projectiles.splice(i, 1);
                continue;
            }

            // 경로상의 모든 적과 충돌 검사
            for (let j = balloons.length - 1; j >= 0; j--) {
                const balloon = balloons[j];
                if (!balloon.active) continue;
                if (projectile.hitTargets.includes(balloon)) continue; // 이미 맞은 적 제외

                if (projectile.mesh.position.distanceTo(balloon.mesh.position) < 1.0) {
                    projectile.hitTargets.push(balloon);
                    const popped = balloon.takeDamage(projectile.damage);
                    createExplosion(balloon.mesh.position, 0xFFD700); // 타격 이펙트
                    
                    if (popped) {
                        createExplosion(balloon.mesh.position, balloon.type === 'fast' ? 0xffa500 : 0xff0000);
                        playExplosionSound();
                        scene.remove(balloon.mesh);
                        balloons.splice(j, 1);
                    }
                }
            }
            continue; // 관통형은 사라지지 않고 계속 진행
        }

        if (!projectile.target) {
            scene.remove(projectile.mesh);
            projectiles.splice(i, 1);
            continue;
        }

        const distanceToTarget = projectile.mesh.position.distanceTo(projectile.target.mesh.position);
        if (distanceToTarget < 0.5) {
            if (projectile.slowAmount > 0) {
                projectile.target.applySlow(projectile.slowAmount);
            }
            
            const popped = projectile.target.takeDamage(projectile.damage);
            if (popped) {
                const balloonIndex = balloons.indexOf(projectile.target);
                if (balloonIndex > -1) {
                    createExplosion(balloons[balloonIndex].mesh.position, balloons[balloonIndex].type === 'fast' ? 0xffa500 : 0xff0000);
                    playExplosionSound();
                    scene.remove(balloons[balloonIndex].mesh);
                    balloons.splice(balloonIndex, 1);
                }
            }
            scene.remove(projectile.mesh);
            projectiles.splice(i, 1);
        }
    }

    for (let i = balloons.length - 1; i >= 0; i--) {
        const balloon = balloons[i];
        balloon.update(delta);

        if (balloon.distance >= 20) { // 20 is the length of the path
            balloon.active = false; // 길 끝에 도달하면 비활성화
            scene.remove(balloon.mesh);
            balloons.splice(i, 1);
            lives--;
            if (livesInfoElement) livesInfoElement.innerText = `목숨: ${lives}`;
            if (lives <= 0) {
                gameOver = true;
                if (gameOverUi) gameOverUi.style.display = 'block';
                if (finalWaveElement) finalWaveElement.innerText = `도달한 웨이브: ${wave}`;
            }
        }
    }


    renderer.render(scene, camera);
}

function initGame() {
    // 캔버스 스타일 설정 (화면 꽉 채우기 및 뒤로 보내기)
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.zIndex = '-1';
    document.body.appendChild(renderer.domElement);

    jellyCountElement = document.getElementById('jelly-count');
    unitButtons = document.querySelectorAll('.unit-button');
    waveInfoElement = document.getElementById('wave-info');
    waveTimerElement = document.getElementById('wave-timer');
    livesInfoElement = document.getElementById('lives-info');
    gameOverUi = document.getElementById('game-over');
    finalWaveElement = document.getElementById('final-wave');
    restartBtn = document.getElementById('restart-btn');
    upgradeUi = document.getElementById('upgrade-ui');
    upgradeInfo = document.getElementById('upgrade-info');
    upgradeBtn = document.getElementById('upgrade-btn');
    sellBtn = document.getElementById('sell-btn');
    closeUpgradeBtn = document.getElementById('close-upgrade-btn');

    // 골드치즈맛 쿠키 버튼: 독립적인 패널로 강제 생성 (기존 UI 무시하고 최상단 표시)
    const specialPanel = document.createElement('div');
    specialPanel.style.position = 'absolute';
    specialPanel.style.bottom = '100px'; // 기존 버튼들보다 위에 배치
    specialPanel.style.right = '20px';
    specialPanel.style.zIndex = '9999'; // 최상단 보장
    specialPanel.style.display = 'flex';
    specialPanel.style.flexDirection = 'column';
    specialPanel.style.gap = '10px';
    document.body.appendChild(specialPanel);

    const btn = document.createElement('button');
    btn.innerText = '👑 골드치즈\n(10000 젤리)';
    btn.style.cssText = `
        background: linear-gradient(45deg, #FFD700, #FFA500);
        color: #000;
        font-weight: bold;
        border: 3px solid #FFF;
        box-shadow: 0 0 10px #FFD700;
        padding: 15px;
        border-radius: 10px;
        cursor: pointer;
        font-size: 14px;
        text-align: center;
    `;
    
    btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (jelly >= jellyCosts['goldencheese']) {
            selectedUnit = 'goldencheese';
            isDragging = true;
            ghostTower.visible = true;
        } else {
            alert('젤리가 부족합니다! (필요: 10000)');
        }
    });
    specialPanel.appendChild(btn);

    unitButtons.forEach(button => {
        const unitType = button.dataset.unit;
        if (!jellyCosts[unitType]) {
            button.style.display = 'none';
        }
        button.addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (unitType && jellyCosts[unitType] && jelly >= jellyCosts[unitType]) {
                selectedUnit = unitType;
                isDragging = true;
                ghostTower.visible = true;
            }
        });
    });

    if (restartBtn) {
        restartBtn.addEventListener('click', () => {
            location.reload();
        });
    }

    if (upgradeBtn) {
        upgradeBtn.addEventListener('click', () => {
            if (selectedTower) {
                const success = selectedTower.upgrade();
                if (success) {
                    updateUpgradeUiText();
                    playShootSound();
                } else {
                    alert('젤리가 부족합니다!');
                }
            }
        });
    }

    if (sellBtn) {
        sellBtn.addEventListener('click', () => {
            if (selectedTower) {
                const refund = Math.floor(selectedTower.totalCost * 0.7);
                jelly += refund;
                if (jellyCountElement) jellyCountElement.innerText = `젤리: ${Math.floor(jelly)}`;
                
                createFloatingText(selectedTower.mesh.position, refund);
                
                scene.remove(selectedTower.mesh);
                const index = towers.indexOf(selectedTower);
                if (index > -1) towers.splice(index, 1);
                
                playShootSound();
                hideUpgradeUi();
            }
        });
    }

    if (closeUpgradeBtn) {
        closeUpgradeBtn.addEventListener('click', hideUpgradeUi);
    }

    animate();
    startWaveTimer();
}

window.addEventListener('DOMContentLoaded', initGame);
