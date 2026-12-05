body {
  margin: 0;
  overflow: hidden;
  background: #87ceeb;
  font-family: monospace, sans-serif;
  touch-action: none;
}

#topBar {
  position: fixed;
  top: 10px;
  right: 10px;
  display: flex;
  gap: 6px;
  z-index: 9998;
}

.top-btn {
  background: rgba(20, 20, 20, 0.85);
  color: #e2e8f0;
  border: 1px solid #475569;
  padding: 8px 14px;
  font-size: 14px;
  border-radius: 4px;
  cursor: pointer;
}

.top-btn.active {
  background: #3b82f6;
  color: white;
  border-color: #60a5fa;
}

#blocksModal {
  display: none;
  position: fixed;
  top: 55px;
  right: 10px;
  width: 220px;
  background: rgba(15, 23, 42, 0.95);
  color: white;
  border: 1px solid #475569;
  border-radius: 8px;
  padding: 12px;
  z-index: 9999;
}

.block-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-top: 8px;
}

.block-item {
  padding: 10px;
  border: 2px solid #475569;
  border-radius: 6px;
  text-align: center;
  cursor: pointer;
}

.block-item.selected {
  border-color: #4ade80;
}

.ctrl {
  position: fixed;
  width: 55px;
  height: 55px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  color: white;
  border: 2px solid rgba(255, 255, 255, 0.3);
  font-size: 18px;
  z-index: 999;
  user-select: none;
}

#crosshair {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: white;
  font-size: 24px;
  pointer-events: none;
  z-index: 900;
  text-shadow: 1px 1px 2px black;
}
