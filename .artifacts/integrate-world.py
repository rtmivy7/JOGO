from pathlib import Path
p=Path('src/App.tsx');s=p.read_text()
def rep(old,new,count=1):
 global s
 assert old in s,old[:130]
 s=s.replace(old,new,count)
rep('  TeamId,','  TeamId,\n  CharacterDeath,')
rep("import { DeathScreen } from './components/DeathScreen';", "import { DeathScreen } from './components/DeathScreen';\nimport { createLivingSky, SUN_POSITION } from './engine/livingSky';\nimport { CorpseManager, CORPSE_LIFETIME_MS } from './engine/corpseManager';")
rep('  const [audioVolume, setAudioVolume] = useState(0.55);', '  const [audioVolume, setAudioVolume] = useState(0.55);\n  const [echoEnabled, setEchoEnabled] = useState(true);')
rep('    mapId: selectedMap,\n    eyeHeight:', '    mapId: selectedMap,\n    deathInfo: null as CharacterDeath | null,\n    eyeHeight:')
rep('  useEffect(() => { soundEngine.setVolume(audioVolume); }, [audioVolume]);', '  useEffect(() => { soundEngine.setVolume(audioVolume); }, [audioVolume]);\n  useEffect(() => { soundEngine.setEchoEnabled(echoEnabled); }, [echoEnabled]);')
rep('    dirLight.position.set(34, 52, 30);', '    dirLight.position.copy(SUN_POSITION).normalize().multiplyScalar(100);')
rep('    fillDirLight.position.set(-34, 40, -32);', '    fillDirLight.position.set(-34, 40, 60);')
rep('    scene.add(arenaGroup);', '    scene.add(arenaGroup);\n    const livingSky = createLivingSky();\n    scene.add(livingSky.root);')
rep("      scene.background = newSettings.lightingMode === 'tactical_night' ? nightSky : daySky;", "      scene.background = newSettings.lightingMode === 'tactical_night' ? nightSky : daySky;\n      livingSky.setNight(newSettings.lightingMode === 'tactical_night');")
rep('    const syncPlayerHud = () => {', '''    const corpses = new CorpseManager(scene, groundAt, resolvePositionCollision);
    const remoteDeathTimes = new Map<string, number>();
    const spawnRemoteCorpse = (death: CharacterDeath) => {
      const ageMs = Math.max(0, Date.now() - death.occurredAt);
      if (ageMs >= CORPSE_LIFETIME_MS || corpses.has(death.id)) return;
      corpses.spawn({
        id: death.id, position: new THREE.Vector3(...death.position), yaw: death.yaw,
        weapon: death.weapon, team: death.team, ageMs,
      });
    };

    const syncPlayerHud = () => {''')
rep("      if (reason === 'death') { sim.hp = 0; sim.deaths += 1; }", '''      if (reason === 'death') {
        sim.hp = 0;
        sim.deaths += 1;
        const playerId = sim.netManager?.localPlayerId || 'local-player';
        sim.deathInfo = {
          id: `${playerId}-${Date.now()}-${sim.deaths}`,
          playerId, occurredAt: Date.now(), team: sim.team!, weapon: sim.activeWeapon,
          yaw: sim.yaw + Math.PI,
          position: [sim.playerPos.x, groundAt(sim.playerPos.x, sim.playerPos.z), sim.playerPos.z],
        };
        corpses.spawn({ id: sim.deathInfo.id, position: new THREE.Vector3(...sim.deathInfo.position), yaw: sim.deathInfo.yaw, weapon: sim.activeWeapon, team: sim.team! });
        publishState();
      }''')
rep('      sim.isRespawning = false;\n      sim.playerPos.copy(pt);', '      sim.isRespawning = false;\n      sim.deathInfo = null;\n      sim.playerPos.copy(pt);')
rep('        const activeIds = new Set(activePlayers.map((p) => p.id));', '''        const activeIds = new Set(activePlayers.map((p) => p.id));
        if (simRef.current.deployed && !simRef.current.inLobby && simRef.current.gameMode === 'online_pvp') {
          for (const player of list) {
            if (player.mapId !== selectedMap || player.hp > 0 || !player.team) continue;
            const fallbackId = `${player.id}-death-${player.deaths}`;
            if (!remoteDeathTimes.has(fallbackId)) remoteDeathTimes.set(fallbackId, Date.now());
            spawnRemoteCorpse(player.death || {
              id: fallbackId, playerId: player.id, team: player.team, weapon: player.weapon,
              yaw: player.yaw + Math.PI, position: [player.x, groundAt(player.x, player.z), player.z],
              occurredAt: remoteDeathTimes.get(fallbackId)!,
            });
          }
        }''')
# Announce the same death snapshot in the health update and kill event.
rep('            const dist = Math.round(Math.hypot(attacker.x - sim.playerPos.x, attacker.z - sim.playerPos.z));', "            const dist = Math.round(Math.hypot(attacker.x - sim.playerPos.x, attacker.z - sim.playerPos.z));\n            finishRound('death', packet.attackerCallsign);")
rep('              distanceMeters: dist,\n            });', '              distanceMeters: dist,\n              death: sim.deathInfo || undefined,\n            });')
rep("\n            finishRound('death', packet.attackerCallsign);\n          }", '\n          }')
rep("        } else if (packet.type === 'kill_event') {\n          const victim", "        } else if (packet.type === 'kill_event') {\n          if (packet.death && packet.victimId !== netManager.localPlayerId) spawnRemoteCorpse(packet.death);\n          const victim")
rep('      const targetMode = newMode || sim.gameMode;', '      sim.deathInfo = null;\n      const targetMode = newMode || sim.gameMode;')
rep('          spawnSparks(explosionPos, info.isHeadshot ? 0xff5500 : 0xff1e42, 20, 1.75);', '          spawnSparks(explosionPos, 0xd3b58c, 6, 0.7);')
rep('          scene.remove(enemy.rig.root);\n          const idx = enemies.indexOf(enemy);', '''          corpses.spawn({ id: `npc-${enemy.id}`, position: enemy.rig.root.position.clone(), yaw: enemy.rig.root.rotation.y, weapon: enemy.equippedWeapon, team: enemy.team, rig: enemy.rig });
          const idx = enemies.indexOf(enemy);''')
rep("        ? sim.activeWeapon === 'sniper'\n          ? 0.32\n          : 0.65", "        ? sim.activeWeapon === 'sniper'\n          ? 0.32\n          : sim.activeWeapon === 'parafal' ? 0.44 : 0.65")
rep('              deaths: sim.deaths,\n              score:', '              deaths: sim.deaths,\n              death: sim.deathInfo || undefined,\n              score:')
rep('      clearAllEnemies();\n      soundEngine.stopCombat();', '      clearAllEnemies();\n      corpses.clear();\n      remoteDeathTimes.clear();\n      soundEngine.stopCombat();')
rep('      audio: soundEngine.getStatus(),', "      audio: soundEngine.getStatus(),\n      corpses: corpses.getStatus(),\n      sky: livingSky.getStatus(),\n      hasChristLandmark: !!scene.getObjectByName('cristo-redentor'),\n      cameraFov: camera.fov,")
rep('      const activeSpec = WEAPONS_CATALOG[sim.activeWeapon];\n\n      // Measure', '      const activeSpec = WEAPONS_CATALOG[sim.activeWeapon];\n      corpses.update(now);\n      livingSky.update(now / 1000);\n\n      // Measure')
rep("        rig.root.visible = !(sim.activeWeapon === 'sniper' && sim.isAds && !sim.isReloading);", "        rig.root.visible = !((sim.activeWeapon === 'sniper' || !!activeSpec.scopeZoom) && sim.isAds && !sim.isReloading);")
# Do not keep animating the live avatar rig after its corpse has been created.
rep('        remoteOperatorRigs.forEach((rRig) => {\n          const prevPos', '        remoteOperatorRigs.forEach((rRig) => {\n          if (!rRig.rig.root.visible) return;\n          const prevPos')
rep('      netManager.destroy();', '      netManager.destroy();\n      corpses.clear();\n      livingSky.dispose();')
rep('        audioVolume={audioVolume}\n        onAudioVolume={setAudioVolume}', '        audioVolume={audioVolume}\n        onAudioVolume={setAudioVolume}\n        echoEnabled={echoEnabled}\n        onEchoEnabled={setEchoEnabled}')
p.write_text(s)
