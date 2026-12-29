'use strict';

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const props = document.querySelector('#props');
const archive = document.querySelector('#archive');
const count = document.querySelector('#count');
const status = document.querySelector('#status');
const caption = document.querySelector('#caption');
const backButton = document.querySelector('#back');
const hintButton = document.querySelector('#hint');
const soundButton = document.querySelector('#sound');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const ink = '#2d211b';
const cream = '#422c23';
const coral = '#a4a4a4';
const mint = '#f7f7f7';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const scenes = [
  { id: 'magnet', prop: '자석', title: '철물의 행성', x: 170, y: 201, w: 62, h: 62, color: '#a6a6a6', duration: 5.3, beat: 2.9, setup: '이 정도 자력이면 나사만 쏙 빠지겠지.', ending: '나사 37개와 노트북 1대가 궤도에 진입했다.' },
  { id: 'copier', prop: '복사기', title: '양면 인쇄', x: 68, y: 292, w: 145, h: 85, color: '#b9b9b9', duration: 6.1, beat: 3.2, setup: '화면이 먹통이면 종이로 뽑아 보자.', ending: '용지함에서 오류까지 양면으로 나왔다.' },
  { id: 'fan', prop: '선풍기', title: '수리실 기상특보', x: 750, y: 262, w: 110, h: 116, color: '#a6a6a6', duration: 5.5, beat: 3.1, setup: '냉각팬이 돌지 않으니 외부 냉각으로.', ending: '수리실에만 국지적으로 키보드가 내렸다.' },
  { id: 'plant', prop: '화분', title: '분갈이 오류', x: 879, y: 271, w: 79, h: 107, color: '#e4e4e4', duration: 5.9, beat: 3.3, setup: '어젯밤 자동 급수량이 두 배로 늘었다.', ending: '새싹이 처음으로 노트북을 수확했다.' },
  { id: 'drone', prop: '드론', title: '반품은 직배송', x: 746, y: 104, w: 156, h: 62, color: '#bcbcbc', duration: 5.9, beat: 3.4, setup: '반품 버튼 대신 반품 드론이 떴다.', ending: '천장도 배송 완료로 처리됐다.' },
  { id: 'tape', prop: '테이프 디스펜서', title: '포장 과잉', x: 620, y: 358, w: 64, h: 52, color: '#999999', duration: 5.5, beat: 3, setup: '일단 움직이는 부분을 전부 고정하자.', ending: '아무것도 움직이지 않는다. 테이프만 빼고.' },
  { id: 'microwave', prop: '전자레인지', title: '팝콘 업데이트', x: 46, y: 132, w: 112, h: 65, color: '#9e9e9e', duration: 6, beat: 3.3, setup: '딩 소리가 나면 업데이트가 끝나는 건가?', ending: '오류 메시지가 팝콘처럼 터져 나왔다.' },
  { id: 'projector', prop: '영사기', title: '블루스크린 상영회', x: 229, y: 137, w: 92, h: 60, color: '#bfbfbf', duration: 6.1, beat: 3.3, setup: '작은 오류를 아주 크게 틀어 봤다.', ending: '이번 상영작은 화면 밖에서도 멈추질 않는다.' },
];

const storageKey = 'late-repair-scenes-v2';
const found = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) {
    for (const scene of scenes) if (saved.includes(scene.id)) found.add(scene.id);
  }
} catch { /* Storage can be disabled in private or local-file sessions. */ }

let playback = null;
let pointed = null;
let focused = null;
let hints = false;
let sound = true;
let audio;
let returnFocus;

function box(x, y, w, h, fill, stroke = ink, radius = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function oval(x, y, rx, ry, fill, stroke = ink) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function path(points, fill, stroke = ink) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function label(text, x, y, size, color = cream, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px "Malgun Gothic", sans-serif';
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

const unit = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * unit(t);
const ease = (t) => 1 - (1 - unit(t)) ** 3;

function room() {
  if (roomArt.naturalWidth) {
    ctx.drawImage(roomArt, 0, 0, WIDTH, HEIGHT);
    return;
  }
  box(0, 0, WIDTH, HEIGHT, '#ffffff', null, 0);
  box(0, 422, WIDTH, 168, '#f9f9f9', null, 0);
  path([[0, 423], [1000, 423]], null, '#aaaaaa');
  for (let x = 0; x <= 1000; x += 55) path([[500 + (x - 500) * .25, 424], [x, 590]], null, '#dedede');
  for (const y of [453, 495, 559]) path([[0, y], [1000, y]], null, '#dedede');

  box(390, 35, 302, 199, '#c4c4c4');
  box(401, 46, 280, 176, '#f8f8f8', '#777777');
  oval(624, 85, 20, 20, '#ffffff', null);
  oval(633, 79, 18, 18, '#f8f8f8', null);
  for (let i = 0; i < 22; i++) {
    const x = 414 + (i * 57) % 250;
    const y = 61 + (i * 23) % 91;
    box(x, y, 2, 2, '#bcbcbc', null);
  }
  for (let i = 0; i < 11; i++) {
    const x = 403 + i * 25;
    const y = 143 + (i * 17) % 54;
    box(x, y, 23, 221 - y, '#e7e7e7', null, 0);
    for (let j = 0; j < 4; j++) box(x + 7, y + 8 + j * 10, 4, 4, j % 2 ? '#fdfdfd' : '#f6f6f6', null, 0);
  }
  path([[542, 43], [542, 226]], null, '#c4c4c4');

  for (const [x, y, w] of [[29, 175, 356], [30, 288, 256], [722, 166, 241]]) {
    box(x, y, w, 13, '#ffffff');
    path([[x + 22, y + 13], [x + 22, y + 34], [x + 78, y + 13]], null, '#808080');
  }

  box(246, 212, 66, 74, '#e4e4e4');
  box(254, 221, 50, 51, '#ffffff', null);
  label('영업중', 278, 250, 13, ink, 'center');
  box(819, 192, 113, 66, '#ffffff', '#8b8b8b');
  label('수리 접수', 875, 219, 17, cream, 'center');
  label('자정까지', 875, 243, 12, '#666666', 'center');
  box(184, 124, 65, 47, '#f5f5f5');
  box(195, 136, 40, 8, '#ffffff', null);
  box(188, 117, 57, 8, '#f8f8f8');
  for (let i = 0; i < 5; i++) box(46 + i * 18, 240 - i % 3 * 8, 16, 45 + i % 3 * 8, ['#ffffff', '#f7f7f7', '#ededed'][i % 3]);

  oval(491, 497, 415, 51, '#f3f3f3', null);
  box(72, 397, 173, 113, '#ffffff', ink, 2);
  for (let i = 0; i < 3; i++) {
    box(84, 411 + 29 * i, 144, 24, '#fafafa');
    box(141, 418 + 29 * i, 30, 6, '#ebebeb');
  }
  box(731, 397, 237, 99, '#ffffff', ink, 2);
  box(746, 412, 206, 67, '#fafafa');
  box(835, 419, 27, 6, '#ededed');

}

function bench() {
  ctx.save();
  ctx.lineWidth = 1.8;
  inkShape('M 336 423 L 318 516 L 330 518 L 352 428 Z M 661 428 L 685 518 L 699 517 L 683 423 Z', '#866043');
  inkShape('M 347 440 L 671 438 L 689 457 L 342 460 Z', '#a27a50');
  inkShape('M 337 387 L 671 386 L 706 409 L 303 411 Z', '#cfad73');
  inkShape('M 303 411 L 706 409 L 703 425 L 307 428 Z', '#a27b52');
  inkShape('M 311 417 Q 456 414 701 414 M 327 421 Q 460 418 682 418 M 348 394 Q 490 392 607 391 M 407 400 Q 569 398 673 398 M 323 502 l 8 -34 M 691 505 l -10 -46', null, '#6e4935');
  for (const x of [322, 347, 494, 670, 691]) oval(x, 420, 2.1, 1.8, '#7a6355', '#4c3a30');
  ctx.restore();
}

const roomArt = new Image();
roomArt.src = './workshop.webp?v=10';
const actorArt = new Image();
actorArt.src = './actors.webp?v=10';
const duetArt = new Image();
duetArt.src = './duets.webp?v=10';
const walkArt = new Image();
walkArt.src = './walk.webp?v=10';
const propArt = new Image();
propArt.src = './props.webp?v=10';
const propFrames = { magnet: 0, copier: 1, fan: 2, plant: 3, drone: 4, tape: 5, microwave: 6, projector: 7 };

function inkShape(commands, fill = null, stroke = ink) {
  const outline = new Path2D(commands);
  if (fill) { ctx.fillStyle = fill; ctx.fill(outline); }
  ctx.strokeStyle = stroke;
  ctx.stroke(outline);
}

const smooth = (t) => {
  const n = unit(t);
  return n * n * (3 - 2 * n);
};
const phase = (time, start, end) => smooth((time - start) / (end - start));

const reactions = {
  magnet: { moment: 'laugh', line: '둘은 긴장이 풀려 마주 보고 웃었다.' },
  copier: { moment: 'photo', line: '구겨진 출력물은 두 사람의 기념사진이 됐다.' },
  fan: { moment: 'laugh', line: '둘은 한동안 웃었다. 퇴근길은 같이 걷기로 했다.' },
  plant: { moment: 'flower', line: '그가 내민 꽃을 받아 든 그녀가 먼저 저녁을 청했다.' },
  drone: { moment: 'coffee', line: '노트북 대신 두 잔의 커피가 도착했다. “잠깐 쉬다 가요.”' },
  tape: { moment: 'hands', line: '테이프가 풀린 뒤에도 둘은 손을 놓지 않았다.' },
  microwave: { moment: 'popcorn', line: '수리실은 잠시 둘만의 심야 영화관이 됐다.' },
  projector: { moment: 'cheek', line: '불이 꺼지기 직전, 그녀가 그의 볼에 살짝 입을 맞췄다.' },
};
const reactionSeconds = 3.65;

const actorCell = { width: 160, height: 256, steps: 7 };
const duetCell = { width: 320, height: 256, steps: 10 };
const adultHeight = 231;
const marks = { clerk: 450, visitor: 591, floor: 529 };

function groundShadow(x, y, width) {
  oval(x, y - 1, width, 4, 'rgba(42, 38, 36, .10)', null);
}

function drawActor(woman, x, y, reach = 0, recoil = 0) {
  if (!actorArt.naturalWidth) return;
  const { width, height, steps } = actorCell;
  const frame = recoil > .04 ? steps + Math.max(1, Math.round(recoil * steps)) : Math.round(reach * steps);
  const bodyHeight = woman ? adultHeight * .965 : adultHeight;
  const bodyWidth = bodyHeight * width / height;
  groundShadow(x, y, 22);
  ctx.drawImage(actorArt, frame * width, woman ? height : 0, width, height, x - bodyWidth / 2, y - bodyHeight, bodyWidth, bodyHeight);
}

function duet(contact, x, y, progress) {
  if (!duetArt.naturalWidth) return;
  const { width, height, steps } = duetCell;
  const bodyWidth = adultHeight * width / height;
  const frame = Math.round(unit(progress) * steps);
  groundShadow(x, y, 66);
  ctx.drawImage(duetArt, frame * width, contact === 'hands' ? 0 : height, width, height, x - bodyWidth / 2, y - adultHeight, bodyWidth, adultHeight);
}

function walkingActor(woman, start, end, time, onset, finish) {
  const advance = unit((time - onset) / (finish - onset));
  if (!walkArt.naturalWidth || advance === 0 || advance === 1) {
    drawActor(woman, mix(start, end, advance), marks.floor);
    return;
  }
  const { width, height } = actorCell;
  const frame = Math.min(3, Math.floor(advance * 4));
  const gaps = [0, .34, .5, .83, 1];
  const stride = mix(gaps[frame], gaps[frame + 1], advance * 4 - frame);
  const x = mix(start, end, stride);
  const bodyHeight = woman ? adultHeight * .965 : adultHeight;
  const bodyWidth = bodyHeight * width / height;
  groundShadow(x, marks.floor, 22);
  ctx.drawImage(walkArt, frame * width, woman ? height : 0, width, height, x - bodyWidth / 2, marks.floor - bodyHeight, bodyWidth, bodyHeight);
}

function reactionFrame(scene, elapsed) {
  const { moment } = reactions[scene.id];
  const still = reducedMotion.matches;
  if ((moment === 'hands' || moment === 'cheek') && duetArt.naturalWidth) {
    if (!still && elapsed < 1.17) {
      const kiss = moment === 'cheek';
      walkingActor(false, marks.clerk, kiss ? 499 : 480, elapsed, .24, 1.11);
      walkingActor(true, marks.visitor, kiss ? 553 : 557, elapsed, .15, 1.1);
    } else {
      const contact = still ? 1 : phase(elapsed, 1.19, 2.18);
      const recover = !still && moment === 'cheek' ? phase(elapsed, 2.65, 3.5) : 0;
      duet(moment, 522, marks.floor, contact - recover * .92);
    }
    return;
  }

  const lift = still ? .75 : phase(elapsed, .2, 1.05) * (1 - phase(elapsed, 2.48, 3.44) * .3);
  const respond = still ? .8 : phase(elapsed, .68, 1.48) * (1 - phase(elapsed, 2.76, 3.48) * .28);
  drawActor(false, marks.clerk, marks.floor, lift);
  drawActor(true, marks.visitor, marks.floor, respond);
  if (lift < .59) return;
  if (moment === 'flower') {
    path([[446, 446], [454, 427]], null);
    oval(455, 425, 6, 6, '#fff');
    oval(455, 425, 2, 2, ink);
  } else if (moment === 'coffee') {
    box(458, 379, 19, 19, '#fff');
    box(581, 379, 19, 19, '#fff');
    inkShape('M 467 372 q -6 -6 0 -11 M 590 372 q -6 -6 0 -11');
  } else if (moment === 'photo') {
    path([[477, 382], [523, 382], [541, 396], [491, 396]], '#fff');
  } else if (moment === 'popcorn') {
    path([[493, 366], [523, 366], [518, 396], [498, 396]], '#fff');
    for (let i = 0; i < 4; i++) oval(498 + i * 7, 364 - i % 2 * 3, 4, 4, '#fff');
  }
}

function actionFrame(scene, elapsed) {
  const still = reducedMotion.matches;
  const reach = scene && !still ? phase(elapsed, .16, .95) * (1 - phase(elapsed, scene.beat - .52, scene.beat - .08)) : 0;
  const recoil = scene && !still ? phase(elapsed, scene.beat - .08, scene.beat + .15) * (1 - phase(elapsed, scene.beat + .43, scene.beat + .98)) : 0;
  const witness = scene && !still ? phase(elapsed, scene.beat + .02, scene.beat + .27) * (1 - phase(elapsed, scene.beat + .62, scene.beat + 1.36)) : 0;
  drawActor(false, marks.clerk, marks.floor, reach, recoil);
  drawActor(true, marks.visitor, marks.floor, 0, witness);
}

function propTile(index, base = 0) {
  const w = 160;
  const h = 144;
  ctx.drawImage(propArt, index % 3 * w, Math.floor(index / 3) * h, w, h, -w / 2, base - h, w, h);
}

function scuff(x, y, amount) {
  if (amount <= 0 || reducedMotion.matches) return;
  const scratches = [[-36,-16,-71,-36],[-29,-4,-74,-11],[-15,-32,-31,-61],
    [2,-35,8,-77],[17,-28,38,-65],[27,-17,75,-47],[35,-3,83,-16],
    [27,13,73,24],[-29,13,-74,30]];
  ctx.save();
  ctx.translate(x,y);
  ctx.globalAlpha *= amount;
  for (let i=0; i<scratches.length; i++) {
    const [x1,y1,x2,y2] = scratches[i];
    const offset = (i % 3 - 1) * 3;
    path([[x1,y1],[mix(x1,x2,.36)+offset,mix(y1,y2,.36)-offset],[x2,y2],
      [mix(x1,x2,.36)-offset,mix(y1,y2,.36)+offset]], i%3 ? '#292929' : null, '#393939');
  }
  ctx.restore();
}

function laptop(x, y, angle = 0, broken = false, paper = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (propArt.naturalWidth && !paper) {
    propTile(8, 11);
    if (broken) {
      inkShape('M -27 -68 l 13 13 -3 13 16 12 -9 16 M -15 -53 l 25 1 15 -13 M -2 -31 l 23 -3 12 6 M 14 -52 l 3 12 14 5', null, '#282828');
    } else {
      ctx.rotate(-.024);
      label('오류 03', 0, -39, 16, ink, 'center');
    }
    ctx.restore();
    return;
  }
  const shell = paper ? '#ffffff' : '#f6f6f6';
  path([[-60, 0], [-70, -70], [52, -70], [60, 0]], shell);
  path([[-52, -10], [-61, -61], [44, -61], [51, -10]], broken ? '#f4f4f4' : '#eeeeee');
  if (broken) {
    path([[-9, -59], [1, -43], [-14, -35], [9, -24], [1, -11]], null, '#2a2a2a');
    path([[1, -43], [23, -46], [29, -57]], null, '#2a2a2a');
  } else {
    box(-44, -48, 79, 25, '#ffffff', null, 2);
    label('오류  03', -5, -30, 15, ink, 'center');
  }
  path([[-60, 0], [60, 0], [83, 13], [-48, 13]], shell);
  path([[-39, 4], [47, 4], [53, 8], [-36, 8]], '#a4a4a4');
  ctx.restore();
}

function drawProp(scene, x = scene.x + scene.w / 2, y = scene.y + scene.h - 5, angle = 0, phase = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (propArt.naturalWidth) {
    propTile(propFrames[scene.id]);
    if (scene.id === 'copier' && phase) {
      path([[-36,-15],[25,-15],[44,5+phase*15],[-19,5+phase*15]], '#fff');
    }
    if (scene.id === 'fan' && phase) {
      ctx.save();
      ctx.translate(0,-61);
      ctx.rotate(phase);
      inkShape('M -25 -13 q 14 -18 34 -14 M -28 0 q 0 21 19 27 M 13 22 q 16 -8 15 -24', null, '#777');
      ctx.restore();
    }
    if (scene.id === 'drone' && phase) {
      for (const side of [-1,1]) {
        path([[side*44-18,-43],[side*44+17,-45+Math.sin(phase)*2]], null, '#676767');
      }
    }
    ctx.restore();
    return;
  }
  switch (scene.id) {
    case 'magnet':
      ctx.lineWidth = 13;
      path([[-18, -37], [-18, -18], [-13, -8], [0, -5], [13, -8], [18, -18], [18, -37]], null, '#505050');
      path([[-18, -37], [-18, -30]], null, '#ababab');
      path([[18, -37], [18, -30]], null, '#ababab');
      break;
    case 'copier':
      box(-65, -56, 130, 56, '#fafafa', ink, 5);
      path([[-63, -56], [-42, -71], [55, -71], [65, -56]], '#ffffff');
      box(-48, -35, 86, 20, '#e7e7e7');
      box(44, -39, 11, 11, phase ? coral : mint);
      if (phase) path([[-35, -28], [30, -28], [45, 9 + phase * 9], [-21, 9 + phase * 9]], '#ffffff');
      break;
    case 'fan':
      box(-27, -9, 54, 11, '#eeeeee');
      box(-6, -49, 12, 42, '#ffffff');
      oval(0, -62, 40, 40, '#f8f8f8');
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(0, -62);
        ctx.rotate(i * Math.PI / 2 + phase);
        oval(1, -17, 9, 17, '#cecece');
        ctx.restore();
      }
      oval(0, -62, 9, 9, mint);
      oval(0, -62, 34, 34, null, '#a9a9a9');
      break;
    case 'plant':
      path([[-24, -32], [23, -32], [16, -1], [-16, -1]], '#f5f5f5');
      path([[0, -31], [0, -67], [-15, -82]], null, '#6b6b6b');
      oval(-17, -77, 15, 9, '#e4e4e4');
      oval(15, -62, 19, 11, '#f9f9f9');
      oval(0, -92, 9, 12, '#ffffff');
      break;
    case 'drone':
      path([[-56, -27], [54, -27]], null, '#7c7c7c');
      box(-24, -39, 48, 23, '#f8f8f8', ink, 8);
      oval(0, -19, 9, 6, '#b7b7b7');
      for (const side of [-1, 1]) {
        box(side * 44 - 6, -32, 12, 13, '#eeeeee');
        oval(side * 44, -34, 14 + Math.abs(Math.sin(phase)) * 9, phase ? 3 : 1, '#929292', null);
      }
      break;
    case 'tape':
      path([[-27, 0], [-24, -29], [-8, -33], [12, -12], [31, -12], [33, 0]], '#ebebeb');
      oval(-10, -21, 12, 12, '#f9f9f9');
      oval(-10, -21, 5, 5, '#b0b0b0');
      break;
    case 'microwave':
      box(-52, -55, 106, 56, '#f8f8f8', ink, 5);
      box(-43, -46, 68, 36, phase ? '#ffffff' : '#dedede');
      for (let i = 0; i < 8; i++) box(-36 + i * 7, -42, 1, 28, '#a4a4a4', null);
      oval(40, -38, 6, 6, '#ffffff');
      box(34, -24, 12, 10, '#ededed');
      break;
    case 'projector':
      box(-39, -39, 77, 38, '#f8f8f8', ink, 7);
      oval(24, -20, 14, 14, '#dedede');
      oval(25, -21, 8, 8, phase ? '#ffffff' : '#ededed');
      for (let i = 0; i < 5; i++) box(-29 + i * 6, -28, 2, 15, '#999999', null);
      break;
  }
  ctx.restore();
}

function effects(scene, time) {
  const p = unit((time - .75) / (scene.beat - .75));
  const after = Math.max(0, time - scene.beat);
  const broken = time >= scene.beat;
  switch (scene.id) {
    case 'magnet': {
      drawProp(scene, mix(200, 480, p), mix(258, 268, p) - Math.sin(p * Math.PI) * 48, p * .4);
      const spin = Math.max(0, time - 1.5) * 5;
      for (let i = 0; i < 8; i++) {
        const a = spin + i * Math.PI / 4;
        const reach = 85 + 32 * Math.sin(spin + i);
        box(481 + Math.cos(a) * reach * p, 336 + Math.sin(a) * 58 * p, p * 10, p * 6, '#f8f8f8');
      }
      laptop(492 + Math.sin(spin) * p * 52, 397 - p * 61 - Math.sin(spin) * p * 15, spin * p * .52, broken);
      break;
    }
    case 'copier': {
      drawProp(scene, 140, 372, 0, p);
      laptop(mix(503, 150, ease(p)), mix(397, 349, p), p * .28, broken);
      for (let i = 0; i < 6; i++) {
        const age = unit((after - i * .16) / 1.3);
        if (age > 0) laptop(152 + age * (90 + i * 40), 359 + age * age * (61 + i * 13), age * i * .24, true, true);
      }
      break;
    }
    case 'fan': {
      drawProp(scene, 805, 373, 0, time * (3 + p * 14));
      for (let i = 0; i < 12; i++) {
        const x = 760 - (time * 250 + i * 79) % 650;
        const y = 286 + i * 12;
        if (p > .2) path([[x, y], [x - 12 - p * 43, y - 4]], null, '#adadad');
        if (broken) box(x, y + 13, 9, 8, '#ededed');
      }
      laptop(mix(505, 272, p) - Math.min(after, 1) * 62, 398 - Math.sin(p * 2) * 96 + Math.min(after, 1) ** 2 * 183, -p * 1.7 - Math.min(after, 1) * 2.3, broken);
      break;
    }
    case 'plant': {
      const lift = ease(after / 1.6);
      const x = mix(503, 610, lift);
      const y = mix(397, 229, lift);
      ctx.lineWidth = 7;
      path([[918, 335], [mix(918, 867, p), 335 - p * 107], [mix(918, 725, p), 335 - p * 90], [mix(918, x, p), mix(335, y - 16, p)]], null, '#666666');
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) oval(mix(912, x, p * i / 9), mix(353, y - 11, p * i / 9) - Math.sin(i / 9 * Math.PI) * p * 71, p * (8 + i), p * 6, scene.color, '#5a5a5a');
      laptop(x, y, Math.sin(after * 5) * lift * .38, broken);
      break;
    }
    case 'drone': {
      const climb = ease(after / 1.1);
      const droneX = mix(824, 500, p);
      const droneY = mix(161, 277, p) - climb * 250;
      drawProp(scene, droneX, droneY, Math.sin(time * 9) * .09, time * 21);
      if (p > .74) path([[droneX, droneY - 13], [510, 395 - climb * 254]], null, '#6b6b6b');
      laptop(503, 397 - climb * 254, Math.sin(time * 8) * climb * .6, broken);
      if (broken) {
        ctx.save();
        ctx.translate(503,53);
        ctx.rotate(-.14);
        label('배송 완료!',0,0,19,ink,'center');
        inkShape('M -63 6 l 124 -6 M -60 9 l 116 -4',null,'#747474');
        ctx.restore();
      }
      break;
    }
    case 'tape': {
      drawProp(scene, mix(652, 505, p) + after * 46, 401 - Math.sin(p * Math.PI) * 124, time * p * 6);
      laptop(503, 397 + Math.min(after, .75) * 95, after * 4.1, broken);
      ctx.lineWidth = 5;
      for (let i = 0; i < Math.floor(p * 11); i++) {
        const offset = (i * 17) % 78;
        path([[447 + offset, 331 + after * 32], [466 + offset, 402 + after * 21]], null, '#bbbbbb');
      }
      ctx.lineWidth = 2;
      break;
    }
    case 'microwave': {
      drawProp(scene, 102, 192, broken ? Math.sin(after * 40) * .08 : 0, p);
      if (!broken) laptop(mix(503, 101, ease(p)), mix(397, 153, p) - Math.sin(p * Math.PI) * 88, -p * .42, false);
      if (broken) {
        for (let i = 0; i < 32; i++) {
          const age = Math.max(0, after - (i % 8) * .09);
          const x = 107 + age * ((i * 53) % 290 - 25);
          const y = 147 - age * ((i * 61) % 330) + age ** 2 * 187;
          if (age > 0) oval(x, y, 4 + i % 5, 5 + i % 4, i % 3 ? '#ffffff' : '#e6e6e6');
        }
        laptop(110 + ease(after) * 154, 154 + unit(after) ** 2 * 241, after * 2.2, true);
      }
      break;
    }
    case 'projector': {
      drawProp(scene, 275, 192, 0, p);
      if (p < .13) { laptop(503, 397); break; }
      path([[299, 172], [606, 85], [618, 384]], 'rgba(100, 100, 100, .09)', '#aaaaaa');
      const shake = reducedMotion.matches ? 0 : Math.sin(time * 36) * p * 9;
      ctx.save();
      ctx.translate(614 + shake,106);
      inkShape('M 0 6 L 253 -8 L 259 187 L 9 193 Z', 'rgba(255,255,255,.79)', '#858585');
      inkShape('M 7 1 L 247 -4 M 9 197 L 264 185 M 261 2 L 266 116', null, '#a4a4a4');
      ctx.rotate(-.04);
      label('오류 03',125,100,48,ink,'center');
      ctx.restore();
      if (broken) {
        for (let i = 0; i < 9; i++) {
          const age = unit((after - i * .09) / 1.3);
          if (age > 0) box(790 - age * (340 + i * 15), 190 + age * (98 + i * 15), 13 + age * 13, 10, scene.color);
        }
      }
      laptop(503, 397, broken ? -.1 : 0, broken);
      break;
    }
  }
  if (broken && after < .29) scuff(scene.id === 'microwave' ? 126 : scene.id === 'plant' ? 602 : 508, 340, 1 - after/.29);
  if (broken && after < .36 && !reducedMotion.matches) {
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const r = 9 + after * 115;
      path([[503 + Math.cos(a) * r, 333 + Math.sin(a) * r], [503 + Math.cos(a) * (r + 18), 333 + Math.sin(a) * (r + 18)]], null, scene.color);
    }
  }
}

function playEffect(cue) {
  if (!sound || audio?.state !== 'running') return;
  const notes = {
    start: [170], magnet: [190, 280], copier: [240, 160, 115],
    fan: [160, 126, 90], plant: [155, 215], drone: [270, 150],
    tape: [148, 115], microwave: [440, 125, 95], projector: [290, 120],
    finish: [440, 590],
  }[cue];
  notes.forEach((pitch, i) => {
    const t = audio.currentTime + i * .086;
    const voice = audio.createOscillator();
    const volume = audio.createGain();
    voice.type = cue === 'finish' ? 'sine' : 'triangle';
    voice.frequency.setValueAtTime(pitch, t);
    voice.frequency.exponentialRampToValueAtTime(pitch * .61, t + .1);
    volume.gain.setValueAtTime(.055, t);
    volume.gain.exponentialRampToValueAtTime(.0002, t + .105);
    voice.connect(volume).connect(audio.destination);
    voice.start(t);
    voice.stop(t + .11);
  });
}

function startScene(scene, button) {
  if (playback) return;
  returnFocus = button;
  if (sound && window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume().then(() => playEffect('start')).catch(() => {});
  }
  playback = { scene, start: performance.now(), impact: false, finished: false };
  props.hidden = true;
  hintButton.hidden = true;
  caption.hidden = false;
  caption.textContent = scene.setup;
  status.textContent = '소동이 시작됐어요.';
  for (const replay of archive.querySelectorAll('button')) replay.disabled = true;
}

function endScene() {
  playback.finished = true;
  const { scene } = playback;
  found.add(scene.id);
  try { localStorage.setItem(storageKey, JSON.stringify([...found])); } catch { /* Still playable without persistence. */ }
  updateArchive();
  caption.hidden = false;
  caption.textContent = reactions[scene.id].line;
  status.textContent = found.size === scenes.length ? '모든 소동을 발견했어요!' : scene.title + ' 장면을 발견했어요.';
  backButton.hidden = false;
  if (document.activeElement === document.body) backButton.focus({ preventScroll: true });
  playEffect('finish');
}

function resetScene() {
  if (!playback?.finished) return;
  const replay = returnFocus?.closest('#archive');
  const id = playback.scene.id;
  playback = null;
  pointed = null;
  focused = null;
  backButton.hidden = true;
  caption.hidden = true;
  props.hidden = false;
  hintButton.hidden = false;
  status.textContent = '수리실을 둘러보고 물건을 눌러 보세요.';
  updateArchive();
  const target = replay ? archive.querySelector('[data-id="' + id + '"]') : returnFocus;
  target?.focus({ preventScroll: true });
}

function updateArchive() {
  const entries = scenes.map((scene, i) => {
    const entry = document.createElement('li');
    if (found.has(scene.id)) {
      const replay = document.createElement('button');
      replay.type = 'button';
      replay.dataset.id = scene.id;
      replay.textContent = scene.title;
      replay.disabled = Boolean(playback);
      replay.setAttribute('aria-label', scene.title + ' 다시 보기');
      replay.addEventListener('click', () => startScene(scene, replay));
      entry.append(replay);
    } else {
      const unknown = document.createElement('span');
      unknown.textContent = '미발견 ' + (i + 1);
      entry.append(unknown);
    }
    return entry;
  });
  archive.replaceChildren(...entries);
  count.textContent = found.size + ' / ' + scenes.length;
}

for (const scene of scenes) {
  const button = document.createElement('button');
  button.className = 'prop';
  button.type = 'button';
  button.setAttribute('aria-label', scene.prop);
  button.style.left = 100 * scene.x / WIDTH + '%';
  button.style.top = 100 * scene.y / HEIGHT + '%';
  button.style.width = 100 * scene.w / WIDTH + '%';
  button.style.height = 100 * scene.h / HEIGHT + '%';
  button.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') pointed = scene; });
  button.addEventListener('pointerleave', () => { pointed = null; });
  button.addEventListener('focus', () => { focused = scene; });
  button.addEventListener('blur', () => { focused = null; });
  button.addEventListener('click', () => startScene(scene, button));
  props.append(button);
}

hintButton.addEventListener('click', () => {
  hints = !hints;
  hintButton.setAttribute('aria-pressed', hints);
});
soundButton.addEventListener('click', () => {
  sound = !sound;
  soundButton.setAttribute('aria-pressed', sound);
  soundButton.textContent = sound ? '소리 켜짐' : '소리 꺼짐';
});
backButton.addEventListener('click', resetScene);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && playback?.finished) resetScene();
});

function draw(time) {
  const scene = playback?.scene;
  const elapsed = scene ? Math.min(scene.duration + reactionSeconds, Math.max(0, (time - playback.start) / 1000)) : 0;
  const reacting = scene && elapsed >= scene.duration;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  room();
  bench();

  const hover = pointed ?? focused;
  for (const prop of scenes) {
    if (prop === scene && prop.id !== 'plant') continue;
    const lit = !scene && (prop === hover || hints);
    if (lit) {
      ctx.save();
      ctx.globalAlpha = prop === hover ? .95 : .40;
      ctx.setLineDash([4, 4]);
      box(prop.x, prop.y, prop.w, prop.h, null, '#914624', 3);
      ctx.restore();
    }
    drawProp(prop);
    if (lit) {
      const x = prop.x + prop.w / 2;
      const y = prop.y - 9;
      const width = prop.prop.length * 18 + 12;
      box(x - width / 2, y - 18, width, 24, '#fff1d7', '#422c23', 2);
      label(prop.prop, x, y, 17, cream, 'center');
    }
  }

  if (scene) {
    if (reacting) {
      const reactionTime = elapsed - scene.duration;
      if (reactionTime >= .22 && !playback.reacting) {
        playback.reacting = true;
        caption.hidden = true;
      }
      reactionFrame(scene, reactionTime);
    } else {
      effects(scene, elapsed);
      actionFrame(scene, elapsed);
    }
    if (!playback.impact && elapsed >= scene.beat) {
      playback.impact = true;
      caption.textContent = scene.ending;
      playEffect(scene.id);
    }
    if (reacting && !playback.finished && elapsed >= scene.duration + reactionSeconds) endScene();
  } else {
    laptop(503, 397);
    actionFrame(null, 0);
  }
  requestAnimationFrame(draw);
}

updateArchive();
requestAnimationFrame(draw);
