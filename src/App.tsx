/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Play, RotateCcw, Palette, Zap } from 'lucide-react';

// --- Types ---
interface Point {
  x: number;
  y: number;
}

interface Obstacle {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  color: string;
  type: 'rect' | 'circle';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const COLORS = {
  player: '#00f2ff',
  bg: '#050505',
  obstacle: '#ff0055',
  accent: '#7000ff',
  particles: ['#00f2ff', '#7000ff', '#ff0055']
};

const SKINS = [
  { name: 'Cyan Core', color: '#00f2ff' },
  { name: 'Plasma Pink', color: '#ff0055' },
  { name: 'Electric Violet', color: '#7000ff' },
  { name: 'Acid Green', color: '#39ff14' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Game State
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [selectedSkin, setSelectedSkin] = useState(SKINS[0]);
  const [showSkins, setShowSkins] = useState(false);

  // Refs for game loop (to avoid re-renders)
  const playerPos = useRef<Point>({ x: 0, y: 0 });
  const obstacles = useRef<Obstacle[]>([]);
  const particles = useRef<Particle[]>([]);
  const frameId = useRef<number>(0);
  const lastTime = useRef<number>(0);
  const spawnTimer = useRef<number>(0);
  const difficulty = useRef<number>(1);

  // Initialize player position
  useEffect(() => {
    if (containerRef.current) {
      const { width, height } = containerRef.current.getBoundingClientRect();
      playerPos.current = { x: width / 2, y: height * 0.8 };
    }
  }, []);

  const spawnObstacle = useCallback((width: number) => {
    const size = 30 + Math.random() * 50;
    const speed = (2 + Math.random() * 3) * difficulty.current;
    const type = Math.random() > 0.3 ? 'rect' : 'circle';
    
    obstacles.current.push({
      id: Date.now() + Math.random(),
      x: Math.random() * (width - size),
      y: -size,
      width: size,
      height: size,
      speed,
      color: COLORS.obstacle,
      type
    });
  }, []);

  const createExplosion = (x: number, y: number, color: string) => {
    for (let i = 0; i < 20; i++) {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10,
        life: 1,
        color
      });
    }
  };

  const gameLoop = useCallback((time: number) => {
    if (!canvasRef.current || !containerRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const deltaTime = time - lastTime.current;
    lastTime.current = time;

    // Clear canvas
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw background grid effect
    ctx.strokeStyle = 'rgba(112, 0, 255, 0.1)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    const offset = (time / 20) % gridSize;
    for (let x = 0; x < canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = offset; y < canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    if (gameState === 'playing') {
      // Update difficulty
      difficulty.current += 0.0001 * deltaTime;
      setScore(s => s + Math.floor(deltaTime / 10));

      // Spawn obstacles
      spawnTimer.current += deltaTime;
      if (spawnTimer.current > 1000 / difficulty.current) {
        spawnObstacle(canvas.width);
        spawnTimer.current = 0;
      }

      // Update and draw obstacles
      obstacles.current = obstacles.current.filter(obs => {
        obs.y += obs.speed;
        
        // Draw obstacle with glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = obs.color;
        ctx.fillStyle = obs.color;
        
        if (obs.type === 'rect') {
          ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
        } else {
          ctx.beginPath();
          ctx.arc(obs.x + obs.width / 2, obs.y + obs.height / 2, obs.width / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;

        // Collision detection
        const dx = (playerPos.current.x) - (obs.x + obs.width / 2);
        const dy = (playerPos.current.y) - (obs.y + obs.height / 2);
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < 20 + obs.width / 2) {
          createExplosion(playerPos.current.x, playerPos.current.y, selectedSkin.color);
          setGameState('gameover');
          return false;
        }

        return obs.y < canvas.height + 100;
      });

      // Draw player
      ctx.shadowBlur = 20;
      ctx.shadowColor = selectedSkin.color;
      ctx.fillStyle = selectedSkin.color;
      ctx.beginPath();
      ctx.arc(playerPos.current.x, playerPos.current.y, 15, 0, Math.PI * 2);
      ctx.fill();
      
      // Inner core
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(playerPos.current.x, playerPos.current.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Update and draw particles
    particles.current = particles.current.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
      
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 4, 4);
      ctx.globalAlpha = 1;
      
      return p.life > 0;
    });

    frameId.current = requestAnimationFrame(gameLoop);
  }, [gameState, selectedSkin, spawnObstacle]);

  useEffect(() => {
    frameId.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(frameId.current);
  }, [gameLoop]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        canvasRef.current.width = width;
        canvasRef.current.height = height;
      }
    };
    
    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) observer.observe(containerRef.current);
    handleResize();
    
    return () => observer.disconnect();
  }, []);

  // Controls
  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameState !== 'playing') return;
    
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      playerPos.current = {
        x: Math.max(20, Math.min(rect.width - 20, clientX - rect.left)),
        y: Math.max(20, Math.min(rect.height - 20, clientY - rect.top))
      };
    }
  };

  const startGame = () => {
    obstacles.current = [];
    particles.current = [];
    setScore(0);
    difficulty.current = 1;
    setGameState('playing');
  };

  useEffect(() => {
    if (gameState === 'gameover') {
      if (score > highScore) setHighScore(score);
    }
  }, [gameState, score, highScore]);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-screen bg-[#050505] overflow-hidden font-sans text-white select-none"
      onMouseMove={handleMove}
      onTouchMove={handleMove}
    >
      <canvas 
        ref={canvasRef}
        className="absolute inset-0 block"
      />

      {/* UI Overlay */}
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between p-8">
        {/* Header */}
        <div className="w-full flex justify-between items-start pointer-events-auto">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-mono">System Status</span>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-mono text-emerald-500">ACTIVE_ASCENT</span>
            </div>
          </div>
          
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-mono">Current Score</span>
            <span className="text-3xl font-mono font-bold text-white tabular-nums">
              {score.toString().padStart(6, '0')}
            </span>
          </div>
        </div>

        {/* Center UI */}
        <AnimatePresence mode="wait">
          {gameState === 'start' && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="pointer-events-auto flex flex-col items-center gap-8 text-center"
            >
              <div className="relative">
                <motion.h1 
                  className="text-7xl md:text-9xl font-black italic uppercase tracking-tighter leading-none"
                  style={{ textShadow: `0 0 30px ${selectedSkin.color}44` }}
                >
                  Neon<br />Ascent
                </motion.h1>
                <div className="absolute -right-4 -top-4">
                  <Zap className="w-8 h-8 text-yellow-400 fill-yellow-400" />
                </div>
              </div>

              <p className="max-w-xs text-white/60 text-sm leading-relaxed">
                Navigate the energy core through the digital void. Avoid all structural anomalies.
              </p>

              <div className="flex flex-col gap-4 w-full max-w-[240px]">
                <button 
                  onClick={startGame}
                  className="group relative flex items-center justify-center gap-3 bg-white text-black py-4 px-8 rounded-full font-bold uppercase tracking-widest transition-all hover:scale-105 active:scale-95"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Initiate
                  <div className="absolute inset-0 rounded-full bg-white blur-xl opacity-0 group-hover:opacity-20 transition-opacity" />
                </button>

                <button 
                  onClick={() => setShowSkins(!showSkins)}
                  className="flex items-center justify-center gap-3 border border-white/20 py-3 px-8 rounded-full text-sm font-medium uppercase tracking-widest transition-all hover:bg-white/5"
                >
                  <Palette className="w-4 h-4" />
                  Customize
                </button>
              </div>
            </motion.div>
          )}

          {gameState === 'gameover' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="pointer-events-auto flex flex-col items-center gap-6 text-center"
            >
              <div className="flex flex-col items-center gap-2">
                <span className="text-sm font-mono text-red-500 uppercase tracking-[0.3em]">Critical Failure</span>
                <h2 className="text-6xl font-black uppercase italic">Core Lost</h2>
              </div>

              <div className="grid grid-cols-2 gap-8 bg-white/5 backdrop-blur-md p-8 rounded-2xl border border-white/10">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Final Score</span>
                  <span className="text-2xl font-mono font-bold">{score}</span>
                </div>
                <div className="flex flex-col items-center border-l border-white/10 pl-8">
                  <span className="text-[10px] uppercase tracking-widest text-white/40 mb-1">High Score</span>
                  <span className="text-2xl font-mono font-bold text-yellow-400">{highScore}</span>
                </div>
              </div>

              <button 
                onClick={startGame}
                className="group flex items-center gap-3 bg-white text-black py-4 px-12 rounded-full font-bold uppercase tracking-widest transition-all hover:scale-105 active:scale-95"
              >
                <RotateCcw className="w-5 h-5" />
                Reboot
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer Info */}
        <div className="w-full flex justify-between items-end">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-widest text-white/30 font-mono">Best Record</span>
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <span className="text-sm font-mono font-bold">{highScore}</span>
            </div>
          </div>
          
          <div className="text-[10px] font-mono text-white/20 uppercase tracking-widest">
            v1.0.4 // protocol_active
          </div>
        </div>
      </div>

      {/* Skin Selector Modal */}
      <AnimatePresence>
        {showSkins && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-xl"
          >
            <div className="w-full max-w-sm flex flex-col gap-8">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold uppercase tracking-widest italic">Core Customization</h3>
                <button onClick={() => setShowSkins(false)} className="text-white/40 hover:text-white">Close</button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {SKINS.map((skin) => (
                  <button
                    key={skin.name}
                    onClick={() => {
                      setSelectedSkin(skin);
                      setShowSkins(false);
                    }}
                    className={`flex flex-col items-center gap-4 p-6 rounded-2xl border-2 transition-all ${
                      selectedSkin.name === skin.name 
                        ? 'border-white bg-white/10' 
                        : 'border-white/10 bg-white/5 hover:border-white/30'
                    }`}
                  >
                    <div 
                      className="w-12 h-12 rounded-full shadow-lg"
                      style={{ 
                        backgroundColor: skin.color,
                        boxShadow: `0 0 20px ${skin.color}88`
                      }}
                    />
                    <span className="text-[10px] font-bold uppercase tracking-widest">{skin.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vignette & Scanlines */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)]" />
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />
    </div>
  );
}
