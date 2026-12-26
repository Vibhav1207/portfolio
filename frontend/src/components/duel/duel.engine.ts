import type { DuelDifficulty } from "../../types/api";
import type { DuelSound } from "./duel.audio";

export type DuelPhase =
    | "idle"
    | "countdown"
    | "fighting"
    | "paused"
    | "round_over"
    | "match_over";

export type FighterPose = "ready" | "attack" | "guard" | "hit";

export type FighterAction =
    | "idle"
    | "attack_windup"
    | "attack_active"
    | "attack_recovery"
    | "guard"
    | "dodge"
    | "stunned"
    | "hit";

export type AttackKind = "quick" | "heavy";

export interface AttackSpec {
    windup: number;
    active: number;
    recovery: number;
    damage: number;
    stamina: number;
    range: number;
    chipRatio: number;
}

export const ATTACK_SPECS: Record<AttackKind, AttackSpec> = {
    quick: { windup: 0.14, active: 0.09, recovery: 0.22, damage: 14, stamina: 16, range: 155, chipRatio: 0.18 },
    heavy: { windup: 0.34, active: 0.12, recovery: 0.38, damage: 28, stamina: 30, range: 175, chipRatio: 0.26 },
};

export const WORLD_W = 1000;
export const ARENA_MIN_X = 95;
export const ARENA_MAX_X = WORLD_W - 95;
export const MAX_HP = 100;
export const MAX_STAMINA = 100;
export const ROUND_DURATION = 45;
export const PARRY_WINDOW = 0.2;
export const DODGE_DURATION = 0.23;
export const DODGE_COOLDOWN = 0.42;
export const DODGE_STAMINA = 24;
export const MOVE_SPEED = 290;
export const FIXED_DT = 1 / 60;

export const DIFFICULTY_MULT: Record<DuelDifficulty, number> = {
    easy: 1.0,
    normal: 1.25,
    hard: 1.6,
};

interface AiProfile {
    reactionDelay: number;
    attackCooldownMin: number;
    attackCooldownMax: number;
    blockChance: number;
    dodgeChance: number;
    heavyChance: number;
    preferredDist: number;
    speedMult: number;
}

const AI_PROFILES: Record<DuelDifficulty, AiProfile> = {
    easy: {
        reactionDelay: 0.55,
        attackCooldownMin: 1.25,
        attackCooldownMax: 2.0,
        blockChance: 0.16,
        dodgeChance: 0.08,
        heavyChance: 0.22,
        preferredDist: 148,
        speedMult: 0.72,
    },
    normal: {
        reactionDelay: 0.34,
        attackCooldownMin: 0.78,
        attackCooldownMax: 1.38,
        blockChance: 0.34,
        dodgeChance: 0.18,
        heavyChance: 0.35,
        preferredDist: 138,
        speedMult: 0.9,
    },
    hard: {
        reactionDelay: 0.2,
        attackCooldownMin: 0.45,
        attackCooldownMax: 0.92,
        blockChance: 0.52,
        dodgeChance: 0.3,
        heavyChance: 0.44,
        preferredDist: 132,
        speedMult: 1.04,
    },
};

export interface FighterState {
    id: "player" | "enemy";
    x: number;
    vx: number;
    facing: 1 | -1;
    hp: number;
    stamina: number;
    action: FighterAction;
    actionTimer: number;
    attackKind: AttackKind;
    attackDidHit: boolean;
    blockStartedAt: number;
    dodgeCooldown: number;
    counterWindow: number;
    flashTimer: number;
    pose: FighterPose;
}

export interface SlashEffect {
    x: number;
    y: number;
    dir: 1 | -1;
    heavy: boolean;
    life: number;
    maxLife: number;
}

export interface SparkParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    color: string;
    size: number;
}

export interface FloatingCallout {
    text: string;
    x: number;
    y: number;
    color: string;
    life: number;
}

export interface DuelInputs {
    left: boolean;
    right: boolean;
    block: boolean;
    quickPressed: boolean;
    heavyPressed: boolean;
    dodgePressed: boolean;
}

export interface DuelHudSnapshot {
    phase: DuelPhase;
    round: number;
    roundTimer: number;
    countdown: number;
    playerHp: number;
    enemyHp: number;
    playerStamina: number;
    enemyStamina: number;
    playerWins: number;
    enemyWins: number;
    bannerText: string;
    wonMatch: boolean;
    perfectParries: number;
    damageDealt: number;
    totalDurationMs: number;
    finalScore: number;
    playerCounterReady: boolean;
}

export interface DuelEngineState {
    phase: DuelPhase;
    difficulty: DuelDifficulty;
    round: number;
    roundTimer: number;
    countdown: number;
    phaseTimer: number;
    matchTime: number;
    hitStop: number;
    shake: number;
    playerWins: number;
    enemyWins: number;
    hpSumOnWonRounds: number;
    perfectParries: number;
    damageDealt: number;
    bannerText: string;
    player: FighterState;
    enemy: FighterState;
    slashes: SlashEffect[];
    sparks: SparkParticle[];
    callouts: FloatingCallout[];
    aiThinkTimer: number;
    aiDecision: "approach" | "retreat" | "hold" | "guard";
    aiAttackCooldown: number;
    aiSawPlayerWindup: boolean;
    aiReactTimer: number;
    onSound?: (kind: DuelSound) => void;
    reducedMotion: boolean;
}

function makeFighter(id: "player" | "enemy"): FighterState {
    return {
        id,
        x: id === "player" ? 290 : WORLD_W - 290,
        vx: 0,
        facing: id === "player" ? 1 : -1,
        hp: MAX_HP,
        stamina: MAX_STAMINA,
        action: "idle",
        actionTimer: 0,
        attackKind: "quick",
        attackDidHit: false,
        blockStartedAt: -99,
        dodgeCooldown: 0,
        counterWindow: 0,
        flashTimer: 0,
        pose: "ready",
    };
}

export function createDuelState(difficulty: DuelDifficulty, reducedMotion: boolean, onSound?: (kind: DuelSound) => void): DuelEngineState {
    return {
        phase: "idle",
        difficulty,
        round: 1,
        roundTimer: ROUND_DURATION,
        countdown: 3,
        phaseTimer: 0,
        matchTime: 0,
        hitStop: 0,
        shake: 0,
        playerWins: 0,
        enemyWins: 0,
        hpSumOnWonRounds: 0,
        perfectParries: 0,
        damageDealt: 0,
        bannerText: "",
        player: makeFighter("player"),
        enemy: makeFighter("enemy"),
        slashes: [],
        sparks: [],
        callouts: [],
        aiThinkTimer: 0,
        aiDecision: "approach",
        aiAttackCooldown: 0.9,
        aiSawPlayerWindup: false,
        aiReactTimer: 0,
        onSound,
        reducedMotion,
    };
}

export function startNewMatch(state: DuelEngineState, difficulty: DuelDifficulty): void {
    state.difficulty = difficulty;
    state.round = 1;
    state.playerWins = 0;
    state.enemyWins = 0;
    state.hpSumOnWonRounds = 0;
    state.perfectParries = 0;
    state.damageDealt = 0;
    state.matchTime = 0;
    resetRound(state);
}

export function resetRound(state: DuelEngineState): void {
    state.player = makeFighter("player");
    state.enemy = makeFighter("enemy");
    state.roundTimer = ROUND_DURATION;
    state.countdown = 3;
    state.phaseTimer = 0.72;
    state.phase = "countdown";
    state.bannerText = `Round ${state.round}`;
    state.hitStop = 0;
    state.shake = 0;
    state.slashes = [];
    state.sparks = [];
    state.callouts = [];
    state.aiAttackCooldown = 0.8;
    state.aiSawPlayerWindup = false;
    state.aiReactTimer = 0;
}

export function computeFinalScore(state: DuelEngineState): number {
    const won = state.playerWins >= 2;
    const raw =
        state.playerWins * 200 +
        state.hpSumOnWonRounds * 2 +
        state.perfectParries * 60 +
        Math.round(state.damageDealt) +
        (won ? 300 : 0) +
        (won ? Math.max(0, Math.round((90 - state.matchTime) * 3)) : 0);
    return Math.min(3500, Math.round(raw * DIFFICULTY_MULT[state.difficulty]));
}

function spawnSparks(state: DuelEngineState, x: number, y: number, color: string, count: number): void {
    if (state.reducedMotion) return;
    for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 90 + Math.random() * 210;
        state.sparks.push({
            x,
            y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed - 60,
            life: 0.25 + Math.random() * 0.2,
            color,
            size: 2.5 + Math.random() * 3,
        });
    }
}

function pushCallout(state: DuelEngineState, text: string, x: number, y: number, color: string): void {
    state.callouts.push({ text, x, y, color, life: 0.72 });
}

function tryStartAttack(state: DuelEngineState, f: FighterState, kind: AttackKind): boolean {
    if (f.action !== "idle" && f.action !== "guard") return false;
    const spec = ATTACK_SPECS[kind];
    if (f.stamina < spec.stamina) return false;
    f.stamina -= spec.stamina;
    f.action = "attack_windup";
    f.attackKind = kind;
    f.actionTimer = spec.windup;
    f.attackDidHit = false;
    f.vx = 0;
    state.onSound?.(kind === "heavy" ? "heavy" : "slash");
    return true;
}

function tryStartDodge(state: DuelEngineState, f: FighterState, moveDir: number): boolean {
    if (f.dodgeCooldown > 0 || f.stamina < DODGE_STAMINA) return false;
    if (f.action !== "idle" && f.action !== "guard" && f.action !== "attack_recovery") return false;
    f.stamina -= DODGE_STAMINA;
    f.action = "dodge";
    f.actionTimer = DODGE_DURATION;
    f.dodgeCooldown = DODGE_COOLDOWN;
    const dir = moveDir !== 0 ? Math.sign(moveDir) : -f.facing;
    f.vx = dir * 560;
    state.onSound?.("dodge");
    return true;
}

function resolveHit(state: DuelEngineState, attacker: FighterState, defender: FighterState): void {
    const spec = ATTACK_SPECS[attacker.attackKind];
    const dist = Math.abs(attacker.x - defender.x);
    if (dist > spec.range) return;
    if (defender.action === "dodge") {
        pushCallout(state, "EVADE", defender.x, 120, "#d6c3a3");
        return;
    }

    const hitX = (attacker.x + defender.x) / 2;
    const isHeavy = attacker.attackKind === "heavy";
    const isBlocking = defender.action === "guard";
    const blockAge = state.matchTime - defender.blockStartedAt;

    if (isBlocking && blockAge >= 0 && blockAge <= PARRY_WINDOW) {
        // Perfect Parry!
        defender.stamina = Math.min(MAX_STAMINA, defender.stamina + 28);
        defender.counterWindow = 1.6;
        attacker.action = "stunned";
        attacker.actionTimer = 0.68;
        attacker.vx = -attacker.facing * 180;
        state.hitStop = 0.085;
        state.shake = state.reducedMotion ? 0 : 9;
        spawnSparks(state, hitX, 150, "#f5d88c", 14);
        pushCallout(state, "PERFECT PARRY!", hitX, 95, "#f5d88c");
        state.onSound?.("parry");
        if (defender.id === "player") state.perfectParries += 1;
        return;
    }

    if (isBlocking) {
        const chip = Math.round(spec.damage * spec.chipRatio);
        defender.hp = Math.max(0, defender.hp - chip);
        defender.stamina = Math.max(0, defender.stamina - (isHeavy ? 18 : 10));
        defender.vx = attacker.facing * (isHeavy ? 160 : 95);
        state.hitStop = 0.035;
        state.shake = state.reducedMotion ? 0 : 4;
        spawnSparks(state, hitX, 150, "#e9ad5f", 7);
        pushCallout(state, `BLOCK -${chip}`, defender.x, 118, "#e8cfa4");
        state.onSound?.("block");
        if (attacker.id === "player") state.damageDealt += chip;
        return;
    }

    const counterMult = attacker.counterWindow > 0 ? 1.5 : 1.0;
    const dmg = Math.round(spec.damage * counterMult);
    attacker.counterWindow = 0;
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.action = "hit";
    defender.actionTimer = isHeavy ? 0.34 : 0.22;
    defender.flashTimer = 0.16;
    defender.vx = attacker.facing * (isHeavy ? 240 : 140);
    state.hitStop = isHeavy ? 0.075 : 0.04;
    state.shake = state.reducedMotion ? 0 : isHeavy ? 10 : 5;
    spawnSparks(state, hitX, 150, "#e04f36", isHeavy ? 14 : 9);
    const label = counterMult > 1 ? `COUNTER -${dmg}` : isHeavy ? `HEAVY -${dmg}` : `-${dmg}`;
    pushCallout(state, label, defender.x, 108, counterMult > 1 ? "#f5d88c" : "#ff8d6b");
    state.onSound?.("hit");
    if (attacker.id === "player") state.damageDealt += dmg;
}

function updateFighterTimers(state: DuelEngineState, f: FighterState, other: FighterState, dt: number): void {
    f.facing = f.x <= other.x ? 1 : -1;
    if (f.dodgeCooldown > 0) f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    if (f.counterWindow > 0) f.counterWindow = Math.max(0, f.counterWindow - dt);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);

    if (f.action === "idle") {
        f.stamina = Math.min(MAX_STAMINA, f.stamina + 26 * dt);
    } else if (f.action === "guard") {
        f.stamina = Math.max(0, f.stamina - 4 * dt);
        if (f.stamina <= 0) f.action = "idle";
    }

    if (f.action !== "idle" && f.action !== "guard") {
        f.actionTimer -= dt;
        if (f.action === "attack_windup" && f.actionTimer <= 0) {
            const spec = ATTACK_SPECS[f.attackKind];
            f.action = "attack_active";
            f.actionTimer = spec.active;
            state.slashes.push({
                x: f.x + f.facing * 68,
                y: 148,
                dir: f.facing,
                heavy: f.attackKind === "heavy",
                life: 0.22,
                maxLife: 0.22,
            });
        } else if (f.action === "attack_active") {
            if (!f.attackDidHit) {
                f.attackDidHit = true;
                resolveHit(state, f, other);
            }
            if (f.actionTimer <= 0) {
                f.action = "attack_recovery";
                f.actionTimer = ATTACK_SPECS[f.attackKind].recovery;
            }
        } else if (f.actionTimer <= 0) {
            f.action = "idle";
            f.vx = 0;
        }
    }

    f.x += f.vx * dt;
    if (f.action === "hit" || f.action === "stunned") {
        f.vx *= 0.85;
    }

    // Clamp inside arena walls
    f.x = Math.min(Math.max(ARENA_MIN_X, f.x), ARENA_MAX_X);

    // Keep slight minimum separation between fighters
    const minSep = 74;
    const dx = other.x - f.x;
    if (Math.abs(dx) < minSep) {
        const push = (minSep - Math.abs(dx)) * 0.5;
        const sign = dx >= 0 ? 1 : -1;
        f.x = Math.min(Math.max(ARENA_MIN_X, f.x - sign * push), ARENA_MAX_X);
        other.x = Math.min(Math.max(ARENA_MIN_X, other.x + sign * push), ARENA_MAX_X);
    }

    // Map combat state to the 4 supplied sprite poses
    if (f.action === "attack_windup" || f.action === "attack_active" || f.action === "attack_recovery") {
        f.pose = "attack";
    } else if (f.action === "guard") {
        f.pose = "guard";
    } else if (f.action === "hit" || f.action === "stunned") {
        f.pose = "hit";
    } else {
        f.pose = "ready";
    }
}

function updateAi(state: DuelEngineState, dt: number): void {
    const ai = state.enemy;
    const pl = state.player;
    const profile = AI_PROFILES[state.difficulty];
    const dist = Math.abs(pl.x - ai.x);

    state.aiAttackCooldown = Math.max(0, state.aiAttackCooldown - dt);
    state.aiThinkTimer -= dt;

    // Fair reaction delay when noticing player's telegraphed windup (no instant input reading)
    if (pl.action === "attack_windup" && dist <= 185) {
        if (!state.aiSawPlayerWindup) {
            state.aiSawPlayerWindup = true;
            state.aiReactTimer = profile.reactionDelay;
        } else {
            state.aiReactTimer -= dt;
            if (state.aiReactTimer <= 0 && (ai.action === "idle" || ai.action === "guard")) {
                const roll = Math.random();
                if (roll < profile.blockChance) {
                    if (ai.action !== "guard") ai.blockStartedAt = state.matchTime;
                    ai.action = "guard";
                } else if (roll < profile.blockChance + profile.dodgeChance) {
                    tryStartDodge(state, ai, -ai.facing);
                }
                state.aiReactTimer = 0.9;
            }
        }
    } else {
        state.aiSawPlayerWindup = false;
        if (ai.action === "guard" && state.aiThinkTimer <= 0) {
            ai.action = "idle";
        }
    }

    if (ai.action !== "idle") return;

    if (state.aiThinkTimer <= 0) {
        state.aiThinkTimer = 0.28 + Math.random() * 0.25;
        if (dist > profile.preferredDist + 24) state.aiDecision = "approach";
        else if (dist < profile.preferredDist - 38) state.aiDecision = "retreat";
        else state.aiDecision = Math.random() < 0.22 ? "guard" : "hold";
    }

    if (dist <= 152 && state.aiAttackCooldown <= 0 && ai.stamina >= 22) {
        const heavy = Math.random() < profile.heavyChance && ai.stamina >= 32;
        if (tryStartAttack(state, ai, heavy ? "heavy" : "quick")) {
            state.aiAttackCooldown =
                profile.attackCooldownMin + Math.random() * (profile.attackCooldownMax - profile.attackCooldownMin);
            return;
        }
    }

    if (state.aiDecision === "approach") {
        ai.vx = ai.facing * MOVE_SPEED * profile.speedMult;
    } else if (state.aiDecision === "retreat") {
        ai.vx = -ai.facing * MOVE_SPEED * profile.speedMult * 0.72;
    } else {
        ai.vx = 0;
    }
}

function finishRound(state: DuelEngineState, winner: "player" | "enemy" | "draw"): void {
    if (winner === "player") {
        state.playerWins += 1;
        state.hpSumOnWonRounds += Math.round(state.player.hp);
        state.bannerText = "Victory";
    } else if (winner === "enemy") {
        state.enemyWins += 1;
        state.bannerText = "Defeat";
    } else {
        state.bannerText = "Draw";
    }
    state.onSound?.("gong");

    if (state.playerWins >= 2 || state.enemyWins >= 2) {
        state.phase = "match_over";
        state.bannerText = state.playerWins >= 2 ? "Crimson Victory" : "Fallen in Battle";
    } else {
        state.phase = "round_over";
        state.phaseTimer = 1.65;
    }
}

export function stepDuel(state: DuelEngineState, inputs: DuelInputs, dt: number): void {
    // Visual effects always decay smoothly
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 32);
    state.slashes.forEach((s) => { s.life -= dt; });
    state.slashes = state.slashes.filter((s) => s.life > 0);
    state.sparks.forEach((sp) => {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 480 * dt;
        sp.life -= dt;
    });
    state.sparks = state.sparks.filter((sp) => sp.life > 0);
    state.callouts.forEach((c) => {
        c.y -= 34 * dt;
        c.life -= dt;
    });
    state.callouts = state.callouts.filter((c) => c.life > 0);

    if (state.phase === "countdown") {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
            state.countdown -= 1;
            if (state.countdown <= 0) {
                state.phase = "fighting";
                state.bannerText = "";
                state.onSound?.("gong");
            } else {
                state.phaseTimer = 0.68;
            }
        }
        return;
    }

    if (state.phase === "round_over") {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
            state.round += 1;
            resetRound(state);
        }
        return;
    }

    if (state.phase !== "fighting") return;

    if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
    }

    state.matchTime += dt;
    state.roundTimer = Math.max(0, state.roundTimer - dt);

    // Apply player inputs
    const pl = state.player;
    const moveDir = (inputs.right ? 1 : 0) - (inputs.left ? 1 : 0);

    if (inputs.dodgePressed) {
        tryStartDodge(state, pl, moveDir);
    } else if (inputs.heavyPressed) {
        tryStartAttack(state, pl, "heavy");
    } else if (inputs.quickPressed) {
        tryStartAttack(state, pl, "quick");
    } else if (inputs.block && (pl.action === "idle" || pl.action === "guard") && pl.stamina > 4) {
        if (pl.action !== "guard") pl.blockStartedAt = state.matchTime;
        pl.action = "guard";
        pl.vx = 0;
    } else if (!inputs.block && pl.action === "guard") {
        pl.action = "idle";
    }

    if (pl.action === "idle") {
        pl.vx = moveDir * MOVE_SPEED;
    }

    updateAi(state, dt);
    updateFighterTimers(state, state.player, state.enemy, dt);
    updateFighterTimers(state, state.enemy, state.player, dt);

    if (state.enemy.hp <= 0) {
        finishRound(state, "player");
    } else if (state.player.hp <= 0) {
        finishRound(state, "enemy");
    } else if (state.roundTimer <= 0) {
        if (state.player.hp > state.enemy.hp) finishRound(state, "player");
        else if (state.enemy.hp > state.player.hp) finishRound(state, "enemy");
        else finishRound(state, "draw");
    }
}

export function getHudSnapshot(state: DuelEngineState): DuelHudSnapshot {
    return {
        phase: state.phase,
        round: state.round,
        roundTimer: Math.ceil(state.roundTimer),
        countdown: state.countdown,
        playerHp: Math.round(state.player.hp),
        enemyHp: Math.round(state.enemy.hp),
        playerStamina: Math.round(state.player.stamina),
        enemyStamina: Math.round(state.enemy.stamina),
        playerWins: state.playerWins,
        enemyWins: state.enemyWins,
        bannerText: state.bannerText,
        wonMatch: state.playerWins >= 2,
        perfectParries: state.perfectParries,
        damageDealt: Math.round(state.damageDealt),
        totalDurationMs: Math.round(state.matchTime * 1000),
        finalScore: computeFinalScore(state),
        playerCounterReady: state.player.counterWindow > 0,
    };
}
