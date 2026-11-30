import Peer, { type DataConnection } from 'peerjs';
import mqtt, { type MqttClient } from 'mqtt';
import { MAP_ID, type MapId, type NetworkPacket, type RemotePlayerState, TEAMS } from '../types/game';
import { isValidEnvelope, PROTOCOL_VERSION, type WireEnvelope } from './networkProtocol';

export type NetworkStatus = 'disconnected' | 'connecting' | 'connected_host' | 'connected_peer' | 'local_only';

interface NetworkCallbacks {
  onStatusChange: (status: NetworkStatus, roomId: string, peerCount: number) => void;
  onPacket: (packet: NetworkPacket) => void;
  onPlayersUpdate: (players: Map<string, RemotePlayerState>) => void;
}

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];

function randomId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else bytes.forEach((_, index) => { bytes[index] = Math.floor(Math.random() * 256); });
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export class TacticalNetworkManager {
  public localPlayerId = `op-${randomId()}`;
  public localCallsign = `GHOST-${Math.floor(10 + Math.random() * 90)}`;
  public localColorHex = TEAMS.policia.colorHex;
  public roomId = '';
  public mapId: MapId = MAP_ID;
  public status: NetworkStatus = 'disconnected';
  public remotePlayers = new Map<string, RemotePlayerState>();

  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private brokers = new Set<MqttClient>();
  private subscribed = new Set<MqttClient>();
  private channel: BroadcastChannel | null = null;
  private seen = new Map<string, number>();
  private lastStateAt = new Map<string, number>();
  private session = 0;
  private isHost = false;
  private signallingReady = false;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private cleanupInterval: ReturnType<typeof setInterval>;
  private callbacks: NetworkCallbacks;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
    try { this.localCallsign = localStorage.getItem('vanguard_callsign')?.slice(0, 14) || this.localCallsign; } catch { /* Storage may be disabled in embedded browsers. */ }
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      let changed = false;
      this.remotePlayers.forEach((player, id) => {
        if (now - player.lastUpdated > 15000) {
          this.remotePlayers.delete(id);
          this.lastStateAt.delete(id);
          changed = true;
        }
      });
      this.seen.forEach((time, id) => { if (now - time > 30000) this.seen.delete(id); });
      if (changed) {
        this.callbacks.onPlayersUpdate(new Map(this.remotePlayers));
        this.refreshStatus();
      }
    }, 2000);
  }

  public setCallsign(value: string) {
    this.localCallsign = value.trim().toUpperCase().replace(/[<>\x00-\x1f]/g, '').slice(0, 14) || 'OPERADOR';
    try { localStorage.setItem('vanguard_callsign', this.localCallsign); } catch { /* Optional persistence. */ }
  }

  public detectRoomFromUrl() { return new URLSearchParams(window.location.search).get('room'); }

  public getInviteUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomId);
    url.searchParams.set('map', this.mapId);
    url.hash = '';
    return url.toString();
  }

  public joinOrCreateRoom(requestedRoomId?: string) {
    this.disconnect();
    const session = this.session;
    const candidate = requestedRoomId || this.detectRoomFromUrl() || `RIO-${randomId().slice(0, 6)}`;
    this.roomId = candidate.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24) || `RIO-${randomId().slice(0, 6).toUpperCase()}`;
    try { history.replaceState(null, '', this.getInviteUrl()); } catch { /* A sandbox may deny URL changes. */ }
    this.status = 'connecting';
    this.notify();
    const topic = `vanguard/maps/v${PROTOCOL_VERSION}/${this.mapId}/${this.roomId}`;
    if ('BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(topic);
      this.channel.onmessage = event => { if (session === this.session) this.receive(event.data); };
    }

    // Mirroring message IDs on both relays prevents split rooms when one broker is unreachable.
    for (const url of BROKERS) {
      try {
        const client = mqtt.connect(url, {
          clientId: `vgd-${randomId().slice(0, 16)}`,
          clean: true, connectTimeout: 8000, reconnectPeriod: 6000, queueQoSZero: false,
        });
        this.brokers.add(client);
        client.on('connect', () => {
          if (session !== this.session) return;
          client.subscribe(topic, { qos: 0 }, error => {
            if (session !== this.session || error) return;
            this.subscribed.add(client);
            this.refreshStatus();
          });
        });
        client.on('message', (receivedTopic, buffer) => {
          if (session !== this.session || receivedTopic !== topic || buffer.length > 16000) return;
          try { this.receive(JSON.parse(buffer.toString())); } catch { /* Drop malformed network input. */ }
        });
        const offline = () => {
          if (session !== this.session) return;
          this.subscribed.delete(client);
          this.refreshStatus();
        };
        client.on('error', offline);
        client.on('offline', offline);
        client.on('close', offline);
      } catch { /* WebRTC and local transport remain available. */ }
    }
    this.openPeer(session, false);
    this.timeout = setTimeout(() => {
      if (session === this.session && this.status === 'connecting') {
        this.status = this.channel ? 'local_only' : 'disconnected';
        this.notify();
      }
    }, 12000);
  }

  private openPeer(session: number, asClient: boolean) {
    const hostId = `vgd-map-v${PROTOCOL_VERSION}-${this.mapId}-${this.roomId.toLowerCase()}`;
    try {
      const options = { debug: 0, config: { iceServers: ICE_SERVERS } };
      const peer = asClient ? new Peer(options) : new Peer(hostId, options);
      this.peer = peer;
      this.isHost = !asClient;
      peer.on('connection', connection => {
        if (session !== this.session) { connection.close(); return; }
        this.attachConnection(connection, session);
      });
      peer.on('open', () => {
        if (session !== this.session) { peer.destroy(); return; }
        this.signallingReady = !asClient;
        if (asClient) this.attachConnection(peer.connect(hostId, { reliable: true }), session);
        this.refreshStatus();
      });
      peer.on('error', error => {
        if (session !== this.session) return;
        if (error.type === 'unavailable-id' && !asClient) {
          peer.destroy();
          this.openPeer(session, true);
        } else {
          this.signallingReady = false;
          this.refreshStatus();
        }
      });
      peer.on('disconnected', () => {
        if (session !== this.session) return;
        this.signallingReady = false;
        this.refreshStatus();
      });
    } catch { this.refreshStatus(); }
  }

  private attachConnection(connection: DataConnection, session: number) {
    this.connections.set(connection.peer, connection);
    connection.on('open', () => { if (session === this.session) this.refreshStatus(); });
    connection.on('data', data => {
      if (session !== this.session || !isValidEnvelope(data, this.roomId)) return;
      this.receive(data);
      if (this.isHost) this.connections.forEach(other => {
        if (other !== connection && other.open) { try { other.send(data); } catch { /* Peer disconnected. */ } }
      });
    });
    const close = () => {
      if (session !== this.session) return;
      this.connections.delete(connection.peer);
      this.refreshStatus();
    };
    connection.on('error', close);
    connection.on('close', close);
  }

  public sendPacket(payload: NetworkPacket) {
    if (!this.roomId) return;
    const envelope: WireEnvelope = {
      version: PROTOCOL_VERSION, room: this.roomId,
      mid: `${this.localPlayerId}-${randomId()}`, senderId: this.localPlayerId, payload,
    };
    this.seen.set(envelope.mid, Date.now());
    try { this.channel?.postMessage(envelope); } catch { /* Channel closed. */ }
    const serialized = JSON.stringify(envelope);
    this.subscribed.forEach(client => {
      if (client.connected) client.publish(`vanguard/maps/v${PROTOCOL_VERSION}/${this.mapId}/${this.roomId}`, serialized, { qos: 0 });
    });
    this.connections.forEach(connection => {
      if (connection.open) { try { connection.send(envelope); } catch { /* Do not queue stale states. */ } }
    });
  }

  private receive(value: unknown) {
    if (!isValidEnvelope(value, this.roomId) || value.senderId === this.localPlayerId || this.seen.has(value.mid)) return;
    this.seen.set(value.mid, Date.now());
    const packet = value.payload;
    if (packet.type === 'player_state') {
      if (packet.player.mapId !== this.mapId) return;
      if (packet.sentAt < (this.lastStateAt.get(packet.player.id) || 0)) return;
      this.lastStateAt.set(packet.player.id, packet.sentAt);
      this.remotePlayers.set(packet.player.id, { ...packet.player, lastUpdated: Date.now(), pingMs: 0 });
      this.callbacks.onPlayersUpdate(new Map(this.remotePlayers));
      this.refreshStatus();
    } else {
      this.callbacks.onPacket(packet);
    }
  }

  private refreshStatus() {
    const online = this.subscribed.size > 0 || [...this.connections.values()].some(connection => connection.open);
    const next: NetworkStatus = online ? (this.isHost ? 'connected_host' : 'connected_peer')
      : this.signallingReady ? 'connected_host'
      : this.channel && (this.remotePlayers.size > 0 || this.status === 'local_only') ? 'local_only' : 'connecting';
    if (next !== this.status) { this.status = next; this.notify(); }
  }

  private notify() { this.callbacks.onStatusChange(this.status, this.roomId, this.remotePlayers.size); }

  public disconnect() {
    this.session++;
    if (this.timeout) clearTimeout(this.timeout);
    this.channel?.close();
    this.channel = null;
    this.brokers.forEach(client => { client.end(true); });
    this.brokers.clear();
    this.subscribed.clear();
    this.connections.forEach(connection => connection.close());
    this.connections.clear();
    this.peer?.destroy();
    this.peer = null;
    this.signallingReady = false;
    this.isHost = false;
    this.remotePlayers.clear();
    this.lastStateAt.clear();
    this.seen.clear();
    this.status = 'disconnected';
    this.callbacks.onPlayersUpdate(new Map());
  }

  public destroy() {
    clearInterval(this.cleanupInterval);
    this.disconnect();
  }
}
