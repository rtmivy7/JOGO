from pathlib import Path
p=Path('src/App.tsx');s=p.read_text()
def rep(old,new,count=1):
 global s
 assert old in s, old[:140]
 s=s.replace(old,new,count)
rep('  MAP_ID,','  MAP_ID,\n  MAPS,\n  MapId,\n  isMapId,')
rep('  buildTacticalArena,\n','')
rep("import { getTeamSpawn, MAP_PLAYER_LIMIT } from './engine/mapConfig';", "import { getGroundHeight, getSpawnOnMap, MAP_PLAYER_LIMIT } from './engine/mapConfig';\nimport { buildMap } from './engine/mapBuilder';\nimport { createSkyTexture } from './engine/materials';\nimport { DeathScreen } from './components/DeathScreen';")
rep('  originPos: THREE.Vector3;\n}', '  originPos: THREE.Vector3;\n  attackerName: string;\n}')
rep('  const [hasStarted, setHasStarted] = useState(false);', '''  const [selectedMap, setSelectedMap] = useState<MapId>(() => {
    const requested = new URLSearchParams(window.location.search).get('map');
    if (isMapId(requested)) return requested;
    try {
      const stored = localStorage.getItem('vanguard_map');
      if (isMapId(stored)) return stored;
    } catch { /* Storage is optional. */ }
    return MAP_ID;
  });
  const [audioVolume, setAudioVolume] = useState(0.55);
  const [endReason, setEndReason] = useState<'death' | 'timeout'>('death');
  const [defeatedBy, setDefeatedBy] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState(false);''')
rep('    ...GRAPHICS_PRESETS.medium,', '    ...GRAPHICS_PRESETS.high,\n    resolutionScale: 1,\n    autoAdaptFps: true,')
rep("    graphicsSettings: { ...GRAPHICS_PRESETS.medium } as GraphicsSettings,", '    graphicsSettings: { ...GRAPHICS_PRESETS.high, resolutionScale: 1, autoAdaptFps: true } as GraphicsSettings,')
rep('  const simRef = useRef({', '  const simRef = useRef({\n    mapId: selectedMap,\n    eyeHeight: 1.72,')
rep('    respawnOnlinePlayerFn: () => {},', '    respawnOnlinePlayerFn: () => {},\n    leaveMissionFn: () => {},')
rep('  useEffect(() => {\n    simRef.current.sensitivity = sensitivity;', '  useEffect(() => { soundEngine.setVolume(audioVolume); }, [audioVolume]);\n\n  useEffect(() => {\n    simRef.current.sensitivity = sensitivity;')
rep('    if (!container) return;\n    let disposed', '''    if (!container) return;
    setEngineReady(false);
    simRef.current.mapId = selectedMap;
    const groundAt = (x: number, z: number) => getGroundHeight(selectedMap, x, z);
    soundEngine.setEnvironment(selectedMap);
    void soundEngine.preload();
    let disposed''')
rep('    scene.fog = sceneFog;', '    scene.fog = sceneFog;\n    const daySky = createSkyTexture();\n    const nightSky = createSkyTexture(true);')
rep('    } = buildTacticalArena();', '    } = buildMap(selectedMap);')
rep('      const resInfo = postProcessor.applySettings(', "      scene.background = newSettings.lightingMode === 'tactical_night' ? nightSky : daySky;\n      const resInfo = postProcessor.applySettings(")
# Central terminal state: timers, input and respawning all stop before the death UI opens.
marker='    // Helper: Respawn local player at a tactical perimeter point'
rep(marker,'''    const finishRound = (reason: 'death' | 'timeout', killer: string | null = null) => {
      const sim = simRef.current;
      if (sim.isGameOver || !sim.deployed) return;
      sim.isGameOver = true;
      sim.isPaused = true;
      sim.isRespawning = false;
      sim.isTriggerHeld = false;
      sim.isReloading = false;
      sim.isAds = false;
      sim.keys = {};
      sim.playerVel.set(0, 0, 0);
      if (reason === 'death') { sim.hp = 0; sim.deaths += 1; }
      timers.forEach(timer => window.clearTimeout(timer));
      timers.clear();
      WEAPON_ORDER.forEach(id => {
        weaponRigs[id].root.visible = false;
        weaponRigs[id].muzzleFlashGroup.visible = false;
      });
      muzzleLight.intensity = 0;
      soundEngine.playDeath();
      if (document.pointerLockElement) document.exitPointerLock();
      setEndReason(reason);
      setDefeatedBy(killer);
      setIsArmoryOpen(false);
      setIsGameOver(true);
    };

'''+marker)
rep('const spawn = getTeamSpawn(sim.team, Math.floor(Math.random() * 3));','const spawn = getSpawnOnMap(selectedMap, sim.team, Math.floor(Math.random() * 3));')
rep('const pt = new THREE.Vector3(spawn.x, 1.72, spawn.z);','const pt = new THREE.Vector3(spawn.x, spawn.y, spawn.z);')
rep('      sim.playerPos.copy(pt);', '      sim.playerPos.copy(pt);\n      sim.eyeHeight = 1.72;\n      sim.isGrounded = true;\n      sim.isPaused = false;\n      sim.isCrouching = false;\n      sim.isAds = false;\n      sim.keys = {};')
rep('        sim.weaponsState[wId].mag = WEAPONS_CATALOG[wId].magSize;', '        sim.weaponsState[wId].mag = WEAPONS_CATALOG[wId].magSize;\n        sim.weaponsState[wId].reserve = WEAPONS_CATALOG[wId].maxReserve;')
rep('player.mapId === MAP_ID', 'player.mapId === selectedMap')
rep('targetPos: new THREE.Vector3(rp.x, 0, rp.z),', 'targetPos: new THREE.Vector3(rp.x, Math.max(groundAt(rp.x, rp.z), rp.y - (rp.isCrouching ? 1.12 : 1.72)), rp.z),')
rep('          soundEngine.playWeaponFire(packet.weapon);', '''          const offset = start.clone().sub(sim.playerPos);
          const distance = offset.length();
          soundEngine.playWeaponFire(packet.weapon, { distance, pan: (offset.x * Math.cos(sim.yaw) - offset.z * Math.sin(sim.yaw)) / Math.max(1, distance) });''')
rep("          if (sim.hp <= 0 || !attacker?.deployed || attacker.team !== packet.attackerTeam || !canDamageTeam(attacker.team, sim.team)) return;", "          if (sim.isGameOver || sim.hp <= 0 || !attacker?.deployed || attacker.mapId !== selectedMap || attacker.team !== packet.attackerTeam || !canDamageTeam(attacker.team, sim.team)) return;")
rep('            sim.deaths += 1;\n            sim.isRespawning = true;\n            sim.isTriggerHeld = false;', '            sim.isTriggerHeld = false;')
old='''            sim.waveAnnouncement = `ELIMINADO POR ${packet.attackerCallsign} // REIMPLANTANDO EM 2S...`;
            sim.waveAnnouncementTimerSec = 2.2;
            setTimeout(() => {
              respawnOnlinePlayer();
            }, 2000);'''
rep(old,"            finishRound('death', packet.attackerCallsign);")
rep('    simRef.current.netManager = netManager;', '    netManager.mapId = selectedMap;\n    simRef.current.netManager = netManager;')
rep('rig.root.position.set(rc.x, 0, rc.z);', 'rig.root.position.set(rc.x, groundAt(rc.x, rc.z), rc.z);')
rep('        resolvePositionCollision(spawnPt, 0.9);', '        resolvePositionCollision(spawnPt, 0.9);\n        spawnPt.y = groundAt(spawnPt.x, spawnPt.z);')
rep('      sim.modeTimerSec = 90;\n      sim.isGameOver = false;', '      sim.modeTimerSec = 90;\n      sim.isGameOver = false;\n      sim.isPaused = sim.inLobby;\n      sim.eyeHeight = 1.72;\n      sim.isGrounded = true;\n      sim.isCrouching = false;\n      sim.isAds = false;')
rep("const spawn = getTeamSpawn(sim.team || 'policia');", "const spawn = getSpawnOnMap(selectedMap, sim.team || 'policia');")
rep('sim.playerPos.set(spawn.x, 1.72, spawn.z);', 'sim.playerPos.set(spawn.x, spawn.y, spawn.z);')
rep('      setKillFeed([]);\n      sim.waveAnnouncement = `MORRO DO SOL', '      setKillFeed([]);\n      setFloatingDamages([]);\n      sim.waveAnnouncement = `${MAPS[selectedMap].name.toUpperCase()}')
# Prevent a terminal screen from being replaced by the arsenal via keyboard shortcuts.
rep("      const code = e.code;\n      simRef.current.keys[code] = true;", "      const code = e.code;\n      if (simRef.current.isGameOver) return;\n      simRef.current.keys[code] = true;")
# Presence publishing is shared by the heartbeat and leaving a match.
rep('    const networkHeartbeat = window.setInterval(() => {', '    const publishState = () => {')
rep('              mapId: MAP_ID,', '              mapId: selectedMap,')
rep('    }, 100);\n    // Warm', '''    };
    const networkHeartbeat = window.setInterval(publishState, 100);
    simRef.current.leaveMissionFn = () => {
      const sim = simRef.current;
      sim.deployed = false;
      sim.inLobby = true;
      sim.isPaused = true;
      sim.isGameOver = false;
      sim.isRespawning = false;
      sim.isReloading = false;
      sim.isAds = false;
      clearInput();
      timers.forEach(timer => window.clearTimeout(timer));
      timers.clear();
      clearAllEnemies();
      soundEngine.stopCombat();
      publishState();
    };
    // Warm''')
rep('      team: simRef.current.team, deployed: simRef.current.deployed, paused: simRef.current.isPaused,', '      team: simRef.current.team, deployed: simRef.current.deployed, paused: simRef.current.isPaused,\n      mapId: selectedMap, gameOver: simRef.current.isGameOver, groundHeight: groundAt(simRef.current.playerPos.x, simRef.current.playerPos.z),\n      audio: soundEngine.getStatus(),')
# Walk and jump relative to terrain, including crouch eye-height transitions.
old='''        sim.playerVel.y -= 18.5 * dt;
        sim.playerPos.addScaledVector(sim.playerVel, dt);

        const targetEyeHeight = sim.isCrouching ? 1.12 : 1.72;
        if (sim.playerPos.y <= targetEyeHeight) {
          sim.playerPos.y = THREE.MathUtils.lerp(sim.playerPos.y, targetEyeHeight, 14 * dt);
          sim.playerVel.y = 0;
          sim.isGrounded = true;
        }

        resolvePositionCollision(sim.playerPos, 0.55);'''
new='''        const previousEyeHeight = sim.eyeHeight;
        sim.eyeHeight = THREE.MathUtils.lerp(sim.eyeHeight, sim.isCrouching ? 1.12 : 1.72, Math.min(1, dt * 14));
        sim.playerPos.y += sim.eyeHeight - previousEyeHeight;
        sim.playerPos.x += sim.playerVel.x * dt;
        sim.playerPos.z += sim.playerVel.z * dt;
        resolvePositionCollision(sim.playerPos, 0.55);
        const groundEyeY = groundAt(sim.playerPos.x, sim.playerPos.z) + sim.eyeHeight;
        if (sim.isGrounded && sim.playerVel.y <= 0) {
          sim.playerPos.y = groundEyeY;
          sim.playerVel.y = 0;
        } else {
          sim.playerVel.y -= 18.5 * dt;
          sim.playerPos.y += sim.playerVel.y * dt;
          if (sim.playerPos.y <= groundEyeY) {
            sim.playerPos.y = groundEyeY;
            sim.playerVel.y = 0;
            sim.isGrounded = true;
          }
        }'''
rep(old,new)
rep('            if (distToPlayer < 2.05) {', '            if (distToPlayer < 2.05 && Math.abs(sim.playerPos.y - sim.eyeHeight - st.position.y) < 2.5) {')
rep('            resolvePositionCollision(ePos, 0.7);', '            resolvePositionCollision(ePos, 0.7);\n            ePos.y = groundAt(ePos.x, ePos.z);')
rep('          resolvePositionCollision(ePos, 0.75);', '          resolvePositionCollision(ePos, 0.75);\n          ePos.y = groundAt(ePos.x, ePos.z);')
rep('          losRaycaster.far = distToPlayer;', '          losRaycaster.far = enemyMuzzlePos.distanceTo(sim.playerPos);')
rep('              enemy.rig.laserBeam.visible = false;\n\n              // Show 3D muzzle', '''              enemy.rig.laserBeam.visible = false;
              const dx = ePos.x - sim.playerPos.x;
              const dz = ePos.z - sim.playerPos.z;
              soundEngine.playWeaponFire(enemy.equippedWeapon, { distance: distToPlayer, pan: (dx * Math.cos(sim.yaw) - dz * Math.sin(sim.yaw)) / Math.max(1, distToPlayer) });

              // Show 3D muzzle''')
rep('                  originPos: ePos.clone(),', '                  originPos: ePos.clone(),\n                  attackerName: enemy.name,')
start=s.index('            if (sim.hp <= 0 && !sim.isRespawning) {')
end=s.index('\n          }\n        }\n\n        // 11.', start)
s=s[:start]+'''            if (sim.hp <= 0) finishRound('death', proj.attackerName);'''+s[end:]
old='''          if (sim.modeTimerSec <= 0) {
            sim.isGameOver = true;
            if (document.pointerLockElement) {
              document.exitPointerLock();
            }
            setIsGameOver(true);
          }'''
rep(old, "          if (sim.modeTimerSec <= 0) finishRound('timeout');")
rep('          if (sc.mesh.position.y < 0.03) {\n            sc.mesh.position.y = 0.03;', '          const casingFloor = groundAt(sc.mesh.position.x, sc.mesh.position.z) + 0.03;\n          if (sc.mesh.position.y < casingFloor) {\n            sc.mesh.position.y = casingFloor;')
rep('        if (sim.graphicsSettings.bloomEnabled || sim.graphicsSettings.sharpenCasEnabled) postProcessor.composer.render();', '        if (postProcessor.smaaPass.enabled || sim.graphicsSettings.bloomEnabled || sim.graphicsSettings.sharpenCasEnabled) postProcessor.composer.render();')
rep('      postProcessor.casPass.dispose();', '      postProcessor.casPass.dispose();\n      postProcessor.smaaPass.dispose();\n      daySky.dispose();\n      nightSky.dispose();')
# Dispose map textures when switching maps, including normal maps hidden by a low preset.
rep('      materials.forEach(material => material.dispose());', '''      const textures = new Set<THREE.Texture>();
      materials.forEach(material => {
        Object.values(material).forEach(value => { if (value instanceof THREE.Texture) textures.add(value); });
        if (material.userData.normalMap instanceof THREE.Texture) textures.add(material.userData.normalMap);
        material.dispose();
      });
      textures.forEach(texture => texture.dispose());''')
rep('  }, []);\n\n  const handleSelectWeapon', '  }, [selectedMap]);\n\n  const handleSelectWeapon')
rep('    simRef.current.restartMissionFn();\n    if (simRef.current.inLobby) return;', '''    const sim = simRef.current;
    if (sim.isGameOver && sim.gameMode === 'online_pvp') sim.respawnOnlinePlayerFn();
    else sim.restartMissionFn();
    soundEngine.unlock();
    if (sim.inLobby) return;''')
rep('  const handleDeploy = (team: TeamId, callsign: string) => {', '  const handleDeploy = (team: TeamId, callsign: string) => {\n    soundEngine.unlock();')
start=s.index('  const handleChooseTeam = () => {')
end=s.index('  return (\n    <div className="relative h-screen',start)
s=s[:start]+'''  const handleReturnToMenu = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    simRef.current.leaveMissionFn();
    setIsArmoryOpen(false);
    setIsGameOver(false);
    setHasStarted(false);
    setTeamSelectionOpen(false);
    setDefeatedBy(null);
    setFloatingDamages([]);
  };

  const handleChooseTeam = handleReturnToMenu;

  const handleSelectMap = (mapId: MapId) => {
    if (mapId === selectedMap) return;
    handleReturnToMenu();
    setEngineReady(false);
    setEngineError(null);
    try { localStorage.setItem('vanguard_map', mapId); } catch { /* Optional persistence. */ }
    const url = new URL(window.location.href);
    url.searchParams.set('map', mapId);
    history.replaceState(null, '', url);
    setSelectedMap(mapId);
  };

'''+s[end:]
rep('      {!showLobby && <>', '      {!showLobby && !isGameOver && <>')
rep('        gameMode={gameMode}\n        graphicsPreset=', '        gameMode={gameMode}\n        mapId={selectedMap}\n        graphicsPreset=')
rep('      {showLobby && <DeploymentLobby\n', '      {showLobby && <DeploymentLobby\n        mapId={selectedMap}\n        onMap={handleSelectMap}\n')
rep('      <ArmoryModal\n', '      {!isGameOver && <ArmoryModal\n        mapId={selectedMap}\n        onMainMenu={handleReturnToMenu}\n        audioVolume={audioVolume}\n        onAudioVolume={setAudioVolume}\n')
rep('        onResupplyAll={handleResupplyAll}\n      />', '''        onResupplyAll={handleResupplyAll}
      />}
      {isGameOver && !showLobby && <DeathScreen
        reason={endReason} killer={defeatedBy} mapId={selectedMap}
        kills={telemetry.kills} score={telemetry.score}
        onRestart={handleRestartMission} onMenu={handleReturnToMenu}
      />}''')
p.write_text(s)
