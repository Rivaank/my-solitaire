import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Play, RotateCcw, Undo2, Trophy, Settings2, Sparkles, ScrollText, Lightbulb, Home, X } from 'lucide-react';

// --- Constants & Game Data ---
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const COLORS = { hearts: 'red', diamonds: 'red', clubs: 'black', spades: 'black' };

const RANK_NAMES = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' };
const getRankName = (rank) => RANK_NAMES[rank] || rank.toString();
const getShortRankName = (rank) => rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : rank.toString();

const SLOGANS = [
  "Unwind, play, repeat.",
  "Your moment of calm.",
  "Solitaire: The perfect escape.",
  "Take a break, play a hand.",
  "Simply classic, perfectly challenging.",
  "A premium experience with classic Bicycle-style cards."
];

const SuitIcon = ({ suit, className = "" }) => {
  switch (suit) {
    case 'hearts': 
      return (
        <svg viewBox="0 0 24 24" className={`fill-current ${className}`} xmlns="http://www.w3.org/2000/svg">
          <path d="M12 21.5l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.5z" />
        </svg>
      );
    case 'diamonds': 
      return (
        <svg viewBox="0 0 24 24" className={`fill-current ${className}`} xmlns="http://www.w3.org/2000/svg">
          <path d="M12 1.5 L21 12 L12 22.5 L3 12 Z" />
        </svg>
      );
    case 'clubs': 
      return (
        <svg viewBox="0 0 24 24" className={`fill-current ${className}`} xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="6.5" r="4.5" />
          <circle cx="6.5" cy="13" r="4.5" />
          <circle cx="17.5" cy="13" r="4.5" />
          <path d="M12 12 C12 12 11.5 21 8.5 22 L15.5 22 C12.5 21 12 12 12 12 Z" />
        </svg>
      );
    case 'spades': 
      return (
        <svg viewBox="0 0 24 24" className={`fill-current ${className}`} xmlns="http://www.w3.org/2000/svg">
          <path d="M12 1.5C12 1.5 3 10 3 14.5C3 17.5 5.5 20 8.5 20C10 20 11.5 19 12 17.5C12.5 19 14 20 15.5 20C18.5 20 21 17.5 21 14.5C21 10 12 1.5 12 1.5z" />
          <path d="M12 16 C12 16 11.5 21.5 8.5 22.5 L15.5 22.5 C12.5 21.5 12 16 12 16 Z" />
        </svg>
      );
    default: 
      return null;
  }
};

const createDeck = () => {
  const deck = [];
  SUITS.forEach(suit => {
    RANKS.forEach(rank => {
      deck.push({ id: `${suit}-${rank}`, suit, rank, color: COLORS[suit], faceUp: false });
    });
  });
  return deck;
};

// --- Seeded PRNG (Mulberry32) ---
const mulberry32 = (a) => {
  return function() {
    var t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
};

const shuffle = (array, randomFn) => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

// --- Main Application Component ---
export default function App() {
  const [gameState, setGameState] = useState('landing');
  const [showSettings, setShowSettings] = useState(false);
  
  const [difficulty, setDifficulty] = useState('easy');
  const [pendingSeed, setPendingSeed] = useState(null);
  const [deckRotations, setDeckRotations] = useState(0);

  // Logical Game State
  const [stock, setStock] = useState([]);
  const [waste, setWaste] = useState([]);
  const [foundations, setFoundations] = useState([[], [], [], []]);
  const [tableaus, setTableaus] = useState([[], [], [], [], [], [], []]);
  
  const [history, setHistory] = useState([]);
  const [moves, setMoves] = useState(0);

  // Seed State
  const [gameSeed, setGameSeed] = useState(null);
  const [seedInput, setSeedInput] = useState('');

  // Auto-Complete & Hint State
  const [isAutoCompleting, setIsAutoCompleting] = useState(false);
  const [hintsRemaining, setHintsRemaining] = useState(3);
  const [activeHint, setActiveHint] = useState(null);

  // Custom Drag State
  const [dragState, setDragState] = useState({
    active: false, cardIds: [], source: null,
    startX: 0, startY: 0, deltaX: 0, deltaY: 0, startTime: 0
  });

  const latestDragState = useRef(dragState);
  useEffect(() => {
    latestDragState.current = dragState;
  }, [dragState]);



  const boardRef = useRef(null);
  
  const currentSlogan = useMemo(() => SLOGANS[Math.floor(Math.random() * SLOGANS.length)], [gameState]);

  // --- Initialization ---
  const startNewGame = (customSeed = null) => {
    const seedToUse = customSeed !== null && customSeed !== '' ? parseInt(customSeed, 10) : Math.floor(Math.random() * 1000000) + 1;
    setGameSeed(seedToUse);
    
    const rng = mulberry32(seedToUse);
    const deck = shuffle(createDeck(), rng);
    const newTableaus = [[], [], [], [], [], [], []];
    
    for (let i = 0; i < 7; i++) {
      for (let j = i; j < 7; j++) {
        const card = deck.pop();
        if (i === j) card.faceUp = true;
        newTableaus[j].push(card);
      }
    }
    
    setStock(deck); setWaste([]);
    setFoundations([[], [], [], []]); setTableaus(newTableaus);
    setHistory([]); setMoves(0); setIsAutoCompleting(false);
    setHintsRemaining(3); setActiveHint(null);
    setDeckRotations(0);
    setGameState('playing');
  };

  // --- Hint System ---
  const requestHint = () => {
    if (hintsRemaining <= 0 || isAutoCompleting || activeHint) return;

    if (waste.length > 0) {
      const card = waste[waste.length - 1];
      for (let i = 0; i < 4; i++) {
        if (canMoveToFoundation(card, i)) {
          setActiveHint({ type: 'move', cardId: card.id, destZone: 'foundation', destCol: i, sourceZone: 'waste' });
          setHintsRemaining(h => h - 1);
          return;
        }
      }
    }
    for (let tIdx = 0; tIdx < 7; tIdx++) {
      const col = tableaus[tIdx];
      if (col.length > 0) {
        const card = col[col.length - 1];
        for (let i = 0; i < 4; i++) {
          if (canMoveToFoundation(card, i)) {
            setActiveHint({ type: 'move', cardId: card.id, destZone: 'foundation', destCol: i, sourceZone: 'tableau', sourceCol: tIdx, sourceIndex: col.length - 1 });
            setHintsRemaining(h => h - 1);
            return;
          }
        }
      }
    }

    if (waste.length > 0) {
      const card = waste[waste.length - 1];
      for (let i = 0; i < 7; i++) {
        if (canMoveToTableau(card, i)) {
          setActiveHint({ type: 'move', cardId: card.id, destZone: 'tableau', destCol: i, sourceZone: 'waste' });
          setHintsRemaining(h => h - 1);
          return;
        }
      }
    }
    for (let tIdx = 0; tIdx < 7; tIdx++) {
      const col = tableaus[tIdx];
      for (let cIdx = 0; cIdx < col.length; cIdx++) {
        const card = col[cIdx];
        if (card.faceUp) {
          if (card.rank === 13 && cIdx === 0) continue;
          for (let dIdx = 0; dIdx < 7; dIdx++) {
            if (tIdx === dIdx) continue;
            if (canMoveToTableau(card, dIdx)) {
              setActiveHint({ type: 'move', cardId: card.id, destZone: 'tableau', destCol: dIdx, sourceZone: 'tableau', sourceCol: tIdx, sourceIndex: cIdx });
              setHintsRemaining(h => h - 1);
              return;
            }
          }
        }
      }
    }

    if (stock.length > 0 || waste.length > 0) {
      setActiveHint({ type: 'stock' });
      setHintsRemaining(h => h - 1);
      return;
    }
  };



  // --- Logic Helpers ---
  const saveStateToHistory = () => {
    setHistory(prev => [...prev, JSON.parse(JSON.stringify({ stock, waste, foundations, tableaus, moves, deckRotations }))]);
  };

  const undo = () => {
    if (history.length === 0 || isAutoCompleting) return;
    const previousState = history[history.length - 1];
    setStock(previousState.stock); setWaste(previousState.waste);
    setFoundations(previousState.foundations); setTableaus(previousState.tableaus);
    setMoves(previousState.moves);
    if (previousState.deckRotations !== undefined) setDeckRotations(previousState.deckRotations);
    setHistory(prev => prev.slice(0, -1));
    setActiveHint(null);
  };

  // --- Auto-Complete Feature ---
  const isWon = foundations.every(f => f.length === 13);
  const canAutoComplete = !isWon && tableaus.every(col => col.every(c => c.faceUp));

  useEffect(() => {
    if (gameState === 'playing' && isWon) {
      const winTimer = setTimeout(() => {
        setGameState('won');
        setIsAutoCompleting(false);
      }, 1500);
      return () => clearTimeout(winTimer);
    }
  }, [foundations, gameState, isWon]);

  useEffect(() => {
    if (isAutoCompleting && gameState === 'playing' && !isWon) {
      const timer = setTimeout(() => {
        const moved = autoPlayStep();
        if (!moved) setIsAutoCompleting(false); 
      }, 70); 
      return () => clearTimeout(timer);
    }
  }, [isAutoCompleting, gameState, stock, waste, foundations, tableaus, isWon]);

  const autoPlayStep = () => {
    let possibleMoves = [];

    for (let fIdx = 0; fIdx < 4; fIdx++) {
      if (waste.length > 0) {
        const card = waste[waste.length - 1];
        if (canMoveToFoundation(card, fIdx)) {
          possibleMoves.push({ source: { zone: 'waste' }, dest: { zone: 'foundation', colIndex: fIdx }, card });
        }
      }
      for (let tIdx = 0; tIdx < 7; tIdx++) {
        const col = tableaus[tIdx];
        if (col.length > 0) {
          const card = col[col.length - 1];
          if (canMoveToFoundation(card, fIdx)) {
            possibleMoves.push({ source: { zone: 'tableau', colIndex: tIdx, cardIndex: col.length - 1 }, dest: { zone: 'foundation', colIndex: fIdx }, card });
          }
        }
      }
    }

    if (possibleMoves.length > 0) {
      possibleMoves.sort((a, b) => a.card.rank - b.card.rank);
      const bestMove = possibleMoves[0];
      executeMove(bestMove.source, bestMove.dest, false);
      return true;
    }

    if (stock.length > 0) {
      handleStockClick(false);
      return true;
    } else if (waste.length > 0) {
      handleStockClick(false); 
      return true;
    }
    return false;
  };

  // --- Move Validation ---
  const canMoveToFoundation = (card, foundationIndex) => {
    if (!card) return false;
    const pile = foundations[foundationIndex];
    if (!pile) return false;
    if (pile.length === 0) return card.rank === 1;
    const topCard = pile[pile.length - 1];
    if (!topCard) return false;
    return card.suit === topCard.suit && card.rank === topCard.rank + 1;
  };

  const canMoveToTableau = (card, tableauIndex) => {
    if (!card) return false;
    const pile = tableaus[tableauIndex];
    if (!pile) return false;
    if (pile.length === 0) return card.rank === 13;
    const topCard = pile[pile.length - 1];
    if (!topCard) return false;
    return topCard.faceUp && card.color !== topCard.color && card.rank === topCard.rank - 1;
  };

  // --- Move Execution ---
  const executeMove = (source, dest, trackHistory = true) => {
    if (trackHistory) saveStateToHistory();
    setMoves(m => m + 1);
    setActiveHint(null);

    let newStock = [...stock], newWaste = [...waste];
    let newFoundations = foundations.map(f => [...f]);
    let newTableaus = tableaus.map(t => [...t]);
    let cardsToMove = [];

    if (source.zone === 'waste') {
      cardsToMove = [newWaste.pop()];
    } else if (source.zone === 'tableau') {
      cardsToMove = newTableaus[source.colIndex].splice(source.cardIndex);
      if (newTableaus[source.colIndex].length > 0) {
        const topCardIdx = newTableaus[source.colIndex].length - 1;
        newTableaus[source.colIndex][topCardIdx] = { 
          ...newTableaus[source.colIndex][topCardIdx], 
          faceUp: true 
        };
      }
    } else if (source.zone === 'foundation') {
      cardsToMove = [newFoundations[source.colIndex].pop()];
    }

    if (dest.zone === 'foundation') {
      newFoundations[dest.colIndex].push(cardsToMove[0]);
    } else if (dest.zone === 'tableau') {
      newTableaus[dest.colIndex] = [...newTableaus[dest.colIndex], ...cardsToMove];
    }

    setStock(newStock); setWaste(newWaste);
    setFoundations(newFoundations); setTableaus(newTableaus);
  };

  const executeAutoMove = (card, source) => {
    if (source.zone === 'waste' || (source.zone === 'tableau' && source.cardIndex === tableaus[source.colIndex].length - 1)) {
      for (let i = 0; i < 4; i++) {
        if (canMoveToFoundation(card, i)) {
          executeMove(source, { zone: 'foundation', colIndex: i });
          return true;
        }
      }
    }
    return false;
  };

  const handleStockClick = (trackHistory = true) => {
    if (trackHistory) saveStateToHistory();
    setMoves(m => m + 1);
    setActiveHint(null);
    
    if (stock.length === 0) {
      if (waste.length === 0) return;
      if (difficulty === 'hard' && deckRotations >= 3) return;

      setStock([...waste].reverse().map(c => ({ ...c, faceUp: false })));
      setWaste([]);
      setDeckRotations(r => r + 1);
    } else {
      const drawCount = difficulty === 'hard' ? Math.min(3, stock.length) : 1;
      const newStock = [...stock];
      const drawnCards = [];
      for(let i=0; i<drawCount; i++) {
        drawnCards.push({ ...newStock.pop(), faceUp: true });
      }
      setStock(newStock);
      setWaste(prev => [...prev, ...drawnCards]);
    }
  };

  // --- Interaction / Drag System ---
  const handlePointerDown = (e, logicalPos, card) => {
    if (isAutoCompleting) return;
    if (e.button !== 0 && e.type !== 'touchstart') return; 
    
    setActiveHint(null);

    if (!card.faceUp && logicalPos.zone !== 'stock') return;
    
    if (logicalPos.zone === 'stock') {
      handleStockClick();
      return;
    }

    e.preventDefault();

    let cardIdsToDrag = [];
    if (logicalPos.zone === 'waste') {
      if (logicalPos.stackIndex !== waste.length - 1) return;
      cardIdsToDrag = [card.id];
    }
    else if (logicalPos.zone === 'foundation') cardIdsToDrag = [card.id];
    else if (logicalPos.zone === 'tableau') {
      const col = tableaus[logicalPos.colIndex];
      cardIdsToDrag = col.slice(logicalPos.cardIndex).map(c => c.id);
    }

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    setDragState({
      active: true, cardIds: cardIdsToDrag, source: logicalPos,
      startX: clientX, startY: clientY, deltaX: 0, deltaY: 0, startTime: Date.now()
    });
  };

  useEffect(() => {
    if (!dragState.active) return;

    const handlePointerMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      setDragState(prev => ({ ...prev, deltaX: clientX - prev.startX, deltaY: clientY - prev.startY }));
    };

    const handlePointerUp = (e) => {
      const { deltaX, deltaY, startTime, source, cardIds } = latestDragState.current;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      const timeElapsed = Date.now() - startTime;
      
      const clientX = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
      const clientY = e.changedTouches ? e.changedTouches[0].clientY : e.clientY;

      setDragState(prev => ({ ...prev, active: false }));

      if (distance < 10 && timeElapsed < 300) {
         let card;
         if (source.zone === 'waste') card = waste[waste.length - 1];
         else if (source.zone === 'tableau') card = tableaus[source.colIndex][source.cardIndex];
         else if (source.zone === 'foundation') card = foundations[source.colIndex][foundations[source.colIndex].length - 1];
         
         if (card) executeAutoMove(card, source);
         return;
      }

      const elemBelow = document.elementFromPoint(clientX, clientY);
      const dropZone = elemBelow?.closest('[data-droptarget]');

      if (dropZone) {
        const destZone = dropZone.getAttribute('data-zone');
        const destCol = parseInt(dropZone.getAttribute('data-col'), 10);
        
        let draggedCard;
        if (source.zone === 'waste') draggedCard = waste[waste.length - 1];
        else if (source.zone === 'tableau') draggedCard = tableaus[source.colIndex][source.cardIndex];
        else if (source.zone === 'foundation') draggedCard = foundations[source.colIndex][foundations[source.colIndex].length - 1];

        if (destZone === 'foundation' && cardIds.length === 1 && draggedCard && canMoveToFoundation(draggedCard, destCol)) {
           executeMove(source, { zone: 'foundation', colIndex: destCol });
        } else if (destZone === 'tableau' && draggedCard && canMoveToTableau(draggedCard, destCol)) {
           executeMove(source, { zone: 'tableau', colIndex: destCol });
        }
      }
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };
  }, [dragState.active, waste, tableaus, foundations, executeMove, canMoveToFoundation, canMoveToTableau]);

  // --- Derived View State ---
  const allCardsPos = useMemo(() => {
    const pos = {};
    stock.forEach((c, i) => pos[c.id] = { zone: 'stock', stackIndex: i });
    waste.forEach((c, i) => pos[c.id] = { zone: 'waste', stackIndex: i });
    foundations.forEach((pile, col) => pile.forEach((c, i) => pos[c.id] = { zone: 'foundation', colIndex: col, stackIndex: i }));
    tableaus.forEach((col, colIdx) => {
      let fDown = 0, fUp = 0;
      col.forEach((c, i) => {
        pos[c.id] = { zone: 'tableau', colIndex: colIdx, stackIndex: i, cardIndex: i, fDown, fUp };
        if (c.faceUp) fUp++; else fDown++;
      });
    });
    return pos;
  }, [stock, waste, foundations, tableaus]);

  const deckCards = useMemo(() => createDeck(), []);

  // --- Rendering Helpers ---
  const getCardStyles = (card, pos, isHintedCard) => {
    if (!pos) return { display: 'none' };
    
    let left = '0px', top = '0px', zIndex = pos.stackIndex;

    if (pos.zone === 'stock') {
      left = `calc(var(--gap-x))`;
      top = `var(--row0-y)`;
      left = `calc(${left} + ${pos.stackIndex * -0.2}px)`;
      top = `calc(${top} + ${pos.stackIndex * -0.2}px)`;
    } else if (pos.zone === 'waste') {
      left = `calc(var(--gap-x) * 2 + var(--cw))`;
      if (difficulty === 'hard') {
        const visibleFanSize = Math.min(3, waste.length);
        const offsetFromTop = (waste.length - 1) - pos.stackIndex;
        const offset = Math.max(0, (visibleFanSize - 1 - offsetFromTop)) * 20;
        left = `calc(var(--gap-x) * 2 + var(--cw) + ${offset}px)`;
      }
      top = `var(--row0-y)`;
    } else if (pos.zone === 'foundation') {
      const c = 3 + pos.colIndex;
      left = `calc(var(--gap-x) * ${c + 1} + var(--cw) * ${c})`;
      top = `var(--row0-y)`;
    } else if (pos.zone === 'tableau') {
      const c = pos.colIndex;
      left = `calc(var(--gap-x) * ${c + 1} + var(--cw) * ${c})`;
      top = `calc(var(--row1-y) + (var(--card-overlap-down) * ${pos.fDown}) + (var(--card-overlap-up) * ${pos.fUp}))`;
    }

    const isDragging = dragState.active && dragState.cardIds.includes(card.id);
    let transform = `translate3d(${left}, ${top}, 0)`;
    
    if (isDragging) {
      transform = `translate3d(calc(${left} + ${dragState.deltaX}px), calc(${top} + ${dragState.deltaY}px), 0) scale(1.03)`;
      zIndex = 1000 + pos.stackIndex;
    } else if (isHintedCard) {
      zIndex = 500 + pos.stackIndex;
    }

    return {
      transform, zIndex,
      transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1)',
      pointerEvents: dragState.active ? 'none' : 'auto'
    };
  };

  // --- Views ---
  if (gameState === 'landing') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white relative overflow-hidden font-serif selection:bg-rose-500/30">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at center, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        
        <div className="z-10 flex flex-col items-center animate-in fade-in zoom-in duration-1000">
          <div className="flex gap-4 mb-8">
            <div className="w-24 h-36 bg-white rounded-xl rotate-[-10deg] shadow-2xl flex items-center justify-center border border-gray-200">
               <SuitIcon suit="spades" className="w-12 h-12 text-slate-900" />
            </div>
            <div className="w-24 h-36 bg-white rounded-xl rotate-[10deg] shadow-2xl flex items-center justify-center border border-gray-200 translate-y-4">
               <SuitIcon suit="hearts" className="w-12 h-12 text-[#E41C1C]" />
            </div>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-br from-yellow-300 to-amber-600 drop-shadow-sm">
            Klondike Solitaire
          </h1>
          <p className="text-slate-300 text-xl mb-10 text-center max-w-lg font-sans italic opacity-90 tracking-wide">
            "{currentSlogan}"
          </p>
          
          <div className="flex flex-col items-center gap-6">
            <button 
              onClick={() => { setPendingSeed(null); setGameState('difficulty-select'); }} 
              className="group relative flex items-center gap-3 px-8 py-4 bg-gradient-to-b from-amber-400 to-amber-600 text-amber-950 font-bold rounded-full hover:from-amber-300 hover:to-amber-500 transition-all transform hover:scale-105 shadow-[0_0_30px_rgba(217,119,6,0.4)] text-xl font-sans"
            >
              <div className="absolute inset-0 rounded-full border border-white/40 group-hover:border-white/60"></div>
              <Play fill="currentColor" />
              Deal Random Game
            </button>
            
            <div className="flex items-center gap-2 bg-slate-800/80 p-2 rounded-full border border-white/10 backdrop-blur-sm shadow-inner transition-all duration-300 focus-within:border-amber-500/50 focus-within:shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              <span className="text-amber-500/70 ml-3 font-mono text-sm font-bold">#</span>
              <input 
                type="text" 
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength="7"
                placeholder="Enter Seed" 
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => { if(e.key === 'Enter' && seedInput) { setPendingSeed(seedInput); setGameState('difficulty-select'); } }}
                className="bg-transparent text-white w-28 outline-none placeholder:text-slate-500 font-mono tracking-widest"
              />
              <button 
                onClick={() => { if(seedInput) { setPendingSeed(seedInput); setGameState('difficulty-select'); } }}
                disabled={!seedInput}
                className="bg-slate-700 text-slate-200 px-4 py-1.5 rounded-full text-sm font-bold hover:bg-slate-600 hover:text-white disabled:opacity-30 disabled:hover:bg-slate-700 disabled:cursor-not-allowed transition-all"
              >
                Play Seed
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'difficulty-select') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white relative overflow-hidden font-serif selection:bg-rose-500/30">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at center, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="z-10 flex flex-col items-center animate-in fade-in zoom-in duration-500">
          <h2 className="text-4xl md:text-6xl font-bold mb-10 text-transparent bg-clip-text bg-gradient-to-br from-yellow-300 to-amber-600 drop-shadow-sm text-center">
            Choose Difficulty
          </h2>
          <div className="flex flex-col sm:flex-row gap-6">
            <button 
              onClick={() => { setDifficulty('easy'); startNewGame(pendingSeed); }}
              className="flex flex-col items-center gap-3 w-64 p-8 bg-slate-800 border-[3px] border-white/10 rounded-3xl hover:border-amber-400 hover:bg-slate-700 hover:shadow-[0_0_20px_rgba(251,191,36,0.4)] transition-all transform hover:scale-105"
            >
              <span className="text-3xl font-bold text-white">Easy</span>
              <span className="text-slate-400 font-sans text-lg">1 Card Draw</span>
            </button>
            <button 
              onClick={() => { setDifficulty('hard'); startNewGame(pendingSeed); }}
              className="flex flex-col items-center gap-3 w-64 p-8 bg-slate-800 border-[3px] border-white/10 rounded-3xl hover:border-red-400 hover:bg-slate-700 hover:shadow-[0_0_20px_rgba(248,113,113,0.4)] transition-all transform hover:scale-105"
            >
              <span className="text-3xl font-bold text-red-400">Hard</span>
              <span className="text-slate-400 font-sans text-lg">3 Card Draw</span>
            </button>
          </div>
          <button 
            onClick={() => setGameState('landing')}
            className="mt-12 px-8 py-3 bg-transparent text-slate-400 border border-slate-600 rounded-full hover:bg-slate-800 hover:text-white transition font-sans font-medium"
          >
            &lt; Back
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'won') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-4 font-sans relative overflow-hidden animate-in fade-in duration-[2000ms]">
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-900/50 to-transparent" />
        <Trophy className="w-24 h-24 text-amber-400 mb-6 drop-shadow-[0_0_40px_rgba(251,191,36,0.6)] animate-bounce" />
        <h2 className="text-6xl font-serif font-bold mb-4 z-10 text-center">Victory!</h2>
        <p className="text-slate-300 text-xl mb-8 z-10 text-center">Brilliant execution in {moves} moves.</p>

        <div className="flex gap-4 z-10 flex-wrap justify-center">
          <button 
            onClick={startNewGame}
            className="px-8 py-4 bg-white text-slate-900 font-bold rounded-full hover:bg-slate-100 transition transform hover:scale-105 shadow-2xl text-lg flex items-center gap-2"
          >
            <Play className="w-5 h-5" fill="currentColor" /> Play Again
          </button>

          <button 
            onClick={() => setGameState('landing')}
            className="px-8 py-4 bg-slate-800 text-white font-bold rounded-full hover:bg-slate-700 transition transform hover:scale-105 shadow-xl text-lg flex items-center gap-2 border border-white/10"
          >
            <Home className="w-5 h-5" /> Main Menu
          </button>
        </div>
      </div>
    );
  }

  const isHintedStock = activeHint?.type === 'stock';

  return (
    <div className="fixed inset-0 bg-[#0c3b22] overflow-hidden font-sans select-none touch-none" ref={boardRef}>
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" 
           style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'100\' height=\'100\' viewBox=\'0 0 100 100\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.8\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100\' height=\'100\' filter=\'url(%23noise)\'/%3E%3C/svg%3E")' }}>
      </div>

      {/* Static Top Bar */}
      <div className="fixed top-0 left-0 right-0 z-50">
        <div className="bg-gradient-to-b from-slate-900/95 to-slate-800/95 backdrop-blur-md border-b border-white/10 px-4 py-3 flex justify-between items-center shadow-2xl relative">
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>

          <div className="flex items-center gap-4 text-white">
             <button 
                onClick={() => setShowSettings(true)}
                className="bg-white/5 p-2 rounded-full hover:bg-white/10 hover:scale-105 hover:text-amber-400 transition-all cursor-pointer disabled:opacity-50 ring-1 ring-white/10 shadow-inner"
                title="Settings"
                disabled={isAutoCompleting}
             >
                <Settings2 className="w-5 h-5" />
             </button>
             <div className="hidden sm:flex flex-col">
                 <span className="text-xl font-serif font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500 leading-none pb-0.5">Solitaire</span>
                 <span className="text-[0.65rem] uppercase tracking-[0.2em] text-slate-400 font-sans leading-none">Premium Edition</span>
             </div>
          </div>
          
          <div className="flex items-center gap-3 sm:gap-6">
            <div className="hidden xs:flex items-center bg-black/40 rounded-full border border-white/10 shadow-inner overflow-hidden">
               <div className="px-3 py-1.5 bg-white/5 border-r border-white/5 text-slate-400 text-xs font-bold uppercase tracking-wider">Moves</div>
               <div className="px-3 py-1.5 text-amber-400 font-mono text-sm font-bold min-w-[3rem] text-center">{moves}</div>
            </div>

            <div className="flex gap-2.5 text-white items-center">


              <button 
                onClick={requestHint} 
                disabled={hintsRemaining <= 0 || isAutoCompleting} 
                className="px-4 py-2 bg-gradient-to-b from-amber-500 to-amber-600 border border-amber-400/50 text-amber-950 rounded-full hover:from-amber-400 hover:to-amber-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border-slate-700 transition-all flex items-center gap-2 shadow-lg font-bold group" 
                title="Highlight a Move"
              >
                <Lightbulb className="w-4 h-4 fill-amber-950/30 group-disabled:fill-none" />
                <span className="text-sm">Hint ({hintsRemaining})</span>
              </button>

              <div className="w-px h-6 bg-white/10 mx-1 hidden sm:block"></div>

              <button onClick={undo} disabled={history.length === 0 || isAutoCompleting} className="p-2.5 bg-white/5 border border-white/10 rounded-full hover:bg-white/10 hover:text-white text-slate-300 disabled:opacity-30 disabled:hover:bg-white/5 transition-all shadow-sm" title="Undo Move">
                <Undo2 className="w-5 h-5" />
              </button>
              <button onClick={startNewGame} disabled={isAutoCompleting} className="p-2.5 bg-white/5 border border-white/10 rounded-full hover:bg-white/10 hover:text-white text-slate-300 disabled:opacity-30 disabled:hover:bg-white/5 transition-all shadow-sm flex items-center justify-center" title="Restart Game">
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute inset-0" style={{
        '--cw': 'clamp(45px, 9vw, 110px)',
        '--ch': 'calc(var(--cw) * 1.4)',
        '--gap-x': 'calc((100vw - (7 * var(--cw))) / 8)',
        '--gap-y': 'clamp(10px, 2vw, 25px)',
        '--row0-y': 'max(85px, 12vh)',
        '--row1-y': 'calc(var(--row0-y) + var(--ch) + var(--gap-y))',
        '--card-overlap-up': 'calc(var(--ch) * 0.22)',
        '--card-overlap-down': 'calc(var(--ch) * 0.1)',
      }}>
        
        {/* Stock Zone */}
        <div className={`absolute w-[var(--cw)] h-[var(--ch)] rounded-xl border-2 flex items-center justify-center text-white/20 cursor-pointer transition-colors
             ${isHintedStock ? 'border-white bg-white/10 animate-pulse ring-2 ring-white/60 shadow-[0_0_12px_rgba(255,255,255,0.5)]' : 'border-white/10 bg-black/10 hover:bg-black/20'}`}
             style={{ left: 'calc(var(--gap-x))', top: 'var(--row0-y)' }}
             onPointerDown={(e) => { e.stopPropagation(); if (!isAutoCompleting) handleStockClick(); }}>
           {stock.length === 0 && difficulty === 'hard' && deckRotations >= 3 ? (
             <X className="w-1/3 h-1/3 pointer-events-none text-red-500/50" />
           ) : (
             <RotateCcw className="w-1/3 h-1/3 pointer-events-none" />
           )}
        </div>

        {/* Foundation Zones */}
        {[0, 1, 2, 3].map(col => {
          const isHintedDest = activeHint?.type === 'move' && activeHint.destZone === 'foundation' && activeHint.destCol === col;
          return (
            <div key={`fdz-${col}`}
                 data-droptarget="true" data-zone="foundation" data-col={col}
                 className="absolute w-[calc(var(--cw)+var(--gap-x))] h-[calc(var(--ch)+var(--gap-y)*2)]"
                 style={{ 
                   left: `calc(var(--gap-x) * ${col + 4} + var(--cw) * ${col + 3} - (var(--gap-x)/2))`, 
                   top: 'calc(var(--row0-y) - var(--gap-y))' 
                 }}>
              <div className={`absolute w-[var(--cw)] h-[var(--ch)] rounded-xl border-2 flex items-center justify-center pointer-events-none transition-all
                   ${isHintedDest ? 'border-white bg-white/10 animate-pulse ring-2 ring-white/60 shadow-[0_0_12px_rgba(255,255,255,0.5)]' : 'border-white/20 bg-black/20'}`}
                   style={{ left: 'calc(var(--gap-x)/2)', top: 'var(--gap-y)' }}>
                {col === 0 && <SuitIcon suit="hearts" className="w-1/3 h-1/3 text-white/10" />}
                {col === 1 && <SuitIcon suit="spades" className="w-1/3 h-1/3 text-white/10" />}
                {col === 2 && <SuitIcon suit="diamonds" className="w-1/3 h-1/3 text-white/10" />}
                {col === 3 && <SuitIcon suit="clubs" className="w-1/3 h-1/3 text-white/10" />}
              </div>
            </div>
          );
        })}

        {/* Tableau Zones */}
        {[0, 1, 2, 3, 4, 5, 6].map(col => {
          const isHintedEmptyDest = activeHint?.type === 'move' && activeHint.destZone === 'tableau' && activeHint.destCol === col && tableaus[col].length === 0;
          return (
            <div key={`tdz-${col}`}
                 data-droptarget="true" data-zone="tableau" data-col={col}
                 className="absolute w-[calc(var(--cw)+var(--gap-x))] h-[calc(100vh-var(--row1-y))] pointer-events-none"
                 style={{ 
                   left: `calc(var(--gap-x) * ${col + 1} + var(--cw) * ${col} - (var(--gap-x)/2))`, 
                   top: 'var(--row1-y)',
                   pointerEvents: 'auto'
                 }}>
               <div className={`absolute w-[var(--cw)] h-[var(--ch)] rounded-xl border-2 transition-all pointer-events-none
                    ${isHintedEmptyDest ? 'border-white bg-white/5 animate-pulse ring-2 ring-white/60 shadow-[0_0_12px_rgba(255,255,255,0.4)]' : 'border-transparent'}`}
                    style={{ left: 'calc(var(--gap-x)/2)', top: '0' }} />
            </div>
          );
        })}

        {/* Render Cards */}
        {deckCards.map(card => {
          const pos = allCardsPos[card.id];
          if (!pos) return null;

          let liveCard = card;
          if (pos.zone === 'stock') liveCard = stock[pos.stackIndex];
          else if (pos.zone === 'waste') liveCard = waste[pos.stackIndex];
          else if (pos.zone === 'foundation') liveCard = foundations[pos.colIndex][pos.stackIndex];
          else if (pos.zone === 'tableau') liveCard = tableaus[pos.colIndex][pos.stackIndex];

          const isHintedSourceCard = activeHint?.type === 'move' && (
            activeHint.cardId === card.id ||
            (activeHint.sourceZone === 'tableau' && 
             pos.zone === 'tableau' && 
             activeHint.sourceCol === pos.colIndex && 
             pos.stackIndex >= activeHint.sourceIndex)
          );
          const isTargetTableauCard = activeHint?.type === 'move' && 
                                      activeHint.destZone === 'tableau' && 
                                      activeHint.destCol === pos.colIndex &&
                                      pos.zone === 'tableau' &&
                                      pos.stackIndex === tableaus[pos.colIndex].length - 1;
          const showPulse = isHintedSourceCard || isTargetTableauCard;

          return (
            <div 
              key={card.id}
              onMouseDown={(e) => handlePointerDown(e, pos, liveCard)}
              onTouchStart={(e) => handlePointerDown(e, pos, liveCard)}
              data-droptarget={pos.zone === 'tableau' || pos.zone === 'foundation' ? "true" : undefined}
              data-zone={pos.zone === 'tableau' || pos.zone === 'foundation' ? pos.zone : undefined}
              data-col={pos.colIndex}
              className={`absolute w-[var(--cw)] h-[var(--ch)] shadow-sm ${isAutoCompleting ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'} group
                ${showPulse ? 'rounded-lg' : 'hover:-translate-y-1'}
              `}
              style={getCardStyles(liveCard, pos, showPulse)}
            >
              <BicycleCard card={liveCard} />
              {showPulse && (
                <div className="absolute inset-0 rounded-lg ring-2 ring-white shadow-[0_0_12px_rgba(255,255,255,0.7)] animate-pulse pointer-events-none z-10"></div>
              )}
            </div>
          );
        })}

      </div>

      {/* Auto Complete Button */}
      {canAutoComplete && !isAutoCompleting && (
        <button 
          onClick={() => setIsAutoCompleting(true)}
          className="fixed bottom-6 right-6 z-50 px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full hover:from-blue-500 hover:to-indigo-500 transition-all transform hover:scale-105 shadow-[0_0_30px_rgba(79,70,229,0.5)] border border-indigo-400/30 text-white animate-pulse flex items-center gap-3"
        >
          <Sparkles className="w-6 h-6 text-blue-200" />
          <span className="text-lg font-bold tracking-wide">Auto Complete</span>
        </button>
      )}

      {showSettings && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="bg-slate-900 border border-white/20 p-6 rounded-2xl shadow-2xl max-w-sm w-full flex flex-col gap-4 text-center">
            <h3 className="text-2xl font-serif font-bold text-amber-400 mb-1">Game Paused</h3>
            <p className="text-slate-400 font-mono text-sm mb-2">Seed: #{gameSeed}</p>
            <button onClick={() => setShowSettings(false)} className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition font-medium">Resume Game</button>
            <button onClick={() => { setShowSettings(false); startNewGame(gameSeed); }} className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition font-medium">Restart This Seed</button>
            <button onClick={() => { setShowSettings(false); startNewGame(); }} className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition font-medium">Deal New Random Game</button>
            <button onClick={() => { setShowSettings(false); setGameState('landing'); }} className="w-full py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl transition font-medium mt-2">Quit to Main Menu</button>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Bicycle-style Card Component ---
const BicycleCard = React.memo(({ card }) => {
  if (!card.faceUp) {
    return (
      <div className="w-full h-full rounded-[0.4rem] shadow-sm overflow-hidden relative bg-white border border-gray-300">
        <img 
          src="./assets/Back_Design.png" 
          alt="Bicycle Card Back"
          className="absolute inset-0 w-full h-full object-cover scale-[1.08] pointer-events-none"
        />
      </div>
    );
  }

  let rankCode = card.rank.toString();
  if (card.rank === 1) rankCode = 'A';
  else if (card.rank === 10) rankCode = '0';
  else if (card.rank === 11) rankCode = 'J';
  else if (card.rank === 12) rankCode = 'Q';
  else if (card.rank === 13) rankCode = 'K';
  
  const suitCode = card.suit.charAt(0).toUpperCase();
  const cardCode = `${rankCode}${suitCode}`;

  return (
    <div className="w-full h-full rounded-[0.4rem] shadow-sm overflow-hidden relative bg-white border border-gray-300">
      <img
        src={`./assets/cards/${cardCode}.png`}
        className="absolute inset-0 w-full h-full object-cover scale-[1.04] pointer-events-none"
        alt={`${card.rank} of ${card.suit}`}
      />
    </div>
  );
});
