import React, { useState, useEffect, useRef } from 'react';
import { Send, UploadCloud, File, Computer, CheckCircle, XCircle, HardDriveDownload } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';

function App() {
  const [peers, setPeers] = useState([]);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [hostname, setHostname] = useState('...');

  useEffect(() => {
    // Check if running in electron
    if (window.electronAPI) {
      window.electronAPI.getHostname().then(setHostname);

      // Check for file passed via command line
      window.electronAPI.getInitialFile().then(file => {
        if (file) {
          setSelectedFile(file);
        }
      });

      window.electronAPI.onPeerDiscovered((peer) => {
        setPeers(prev => {
          if (!prev.find(p => p.id === peer.id)) {
            return [...prev, peer];
          }
          return prev;
        });
      });

      window.electronAPI.onTransferProgress(({ fileName, progress }) => {
        setTransfers(prev => {
          const existing = prev.find(t => t.fileName === fileName && t.type === 'upload');
          if (existing) {
            return prev.map(t => t.fileName === fileName && t.type === 'upload' ? { ...t, progress, status: 'transferring' } : t);
          }
          return [...prev, { fileName, progress, type: 'upload', status: 'transferring' }];
        });
      });

      window.electronAPI.onTransferComplete(({ fileName }) => {
        setTransfers(prev => prev.map(t => t.fileName === fileName && t.type === 'upload' ? { ...t, progress: 100, status: 'complete' } : t));
        setSelectedFile(null); // Reset selection after success
      });

      window.electronAPI.onTransferError(({ fileName, error }) => {
        setTransfers(prev => prev.map(t => t.fileName === fileName && t.type === 'upload' ? { ...t, status: 'error', error } : t));
      });

      window.electronAPI.onIncomingFileComplete(({ filename, size }) => {
        setTransfers(prev => [...prev, { fileName: filename, progress: 100, type: 'download', status: 'complete', size }]);
      });
    } else {
      // Mock data for browser testing
      setHostname('Mock-PC');
      setPeers([
        { id: '1', hostname: 'Desktop-John', ip: '192.168.1.5' },
        { id: '2', hostname: 'MacBook-Pro', ip: '192.168.1.12' }
      ]);
    }
  }, []);

  const handleSelectFileClick = async () => {
    if (window.electronAPI) {
      const result = await window.electronAPI.selectFile();
      if (!result.canceled && result.filePaths.length > 0) {
        const filePath = result.filePaths[0];
        // Extract filename roughly
        const fileName = filePath.split('\\').pop().split('/').pop();
        setSelectedFile({ path: filePath, name: fileName });
      }
    }
  };

  const handleSend = () => {
    if (!selectedPeer || !selectedFile || !window.electronAPI) return;
    
    // Add transfer to list
    setTransfers(prev => [...prev, { fileName: selectedFile.name, progress: 0, type: 'upload', status: 'starting' }]);
    
    window.electronAPI.sendFile(selectedPeer.ip, selectedPeer.port || 3000, selectedFile.path, selectedFile.name)
      .catch(err => console.error('Send error:', err));
  };

  return (
    <>
      <div className="titlebar"></div>
      <div className="app-container">
        
        {/* Sidebar */}
        <div className="sidebar glass-panel">
          <div className="brand">
            <Send color="#8b5cf6" size={28} />
            <h1>LanDrop</h1>
          </div>
          <div style={{fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '15px'}}>
            Your PC: <strong>{hostname}</strong>
          </div>
          
          <h3 style={{fontSize: '14px', marginBottom: '10px', color: 'var(--text-secondary)'}}>
            Available Devices ({peers.length})
          </h3>
          
          {peers.length === 0 ? (
            <div className="empty-state">
              <Computer size={40} opacity={0.2} />
              <p>Searching for devices on network...</p>
              <div className="pulse-glow" style={{width: '20px', height: '20px', borderRadius: '50%', background: 'var(--accent-primary)', marginTop: '20px'}}></div>
            </div>
          ) : (
            <div className="peer-list">
              <AnimatePresence>
                {peers.map(peer => (
                  <motion.div
                    key={peer.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`peer-card ${selectedPeer?.id === peer.id ? 'active' : ''}`}
                    onClick={() => setSelectedPeer(peer)}
                  >
                    <div className="peer-icon">
                      <Computer size={20} />
                    </div>
                    <div className="peer-info">
                      <span className="peer-name">{peer.hostname}</span>
                      <span className="peer-ip">{peer.ip}</span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="main-content glass-panel">
          <div 
            className={`drop-zone ${isDragging ? 'active' : ''} ${selectedFile ? 'has-file' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              // Handle drop via electron if possible, but standard web API might not give full path
              // In a real Electron app, HTML5 File object has a .path property
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const file = e.dataTransfer.files[0];
                if (file.path) {
                  setSelectedFile({ path: file.path, name: file.name });
                } else {
                  alert('Drag and drop full file paths requires Electron environment.');
                }
              }
            }}
          >
            {selectedFile ? (
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }}
                className="animate-fade-in" 
                style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}
              >
                <div className="drop-icon-container" style={{background: 'rgba(99, 102, 241, 0.2)', color: 'var(--accent-primary)'}}>
                  <File size={36} />
                </div>
                <h2 style={{marginBottom: '5px'}}>{selectedFile.name}</h2>
                <p style={{color: 'var(--text-secondary)', marginBottom: '20px'}}>Ready to send</p>
                <button 
                  className="btn-primary"
                  onClick={handleSend}
                  disabled={!selectedPeer}
                >
                  <Send size={18} />
                  {selectedPeer ? `Send to ${selectedPeer.hostname}` : 'Select a device first'}
                </button>
                <button 
                  style={{marginTop: '15px', background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', textDecoration: 'underline'}}
                  onClick={() => setSelectedFile(null)}
                >
                  Clear Selection
                </button>
              </motion.div>
            ) : (
              <>
                <div className="drop-icon-container">
                  <UploadCloud size={36} />
                </div>
                <h2 style={{marginBottom: '10px'}}>Select a file to share</h2>
                <p style={{color: 'var(--text-secondary)', marginBottom: '20px'}}>
                  Drag and drop a file here, or click to browse
                </p>
                <button className="btn-primary" onClick={handleSelectFileClick}>
                  Browse Files
                </button>
              </>
            )}
          </div>

          {/* Transfers Activity */}
          <AnimatePresence>
            {transfers.length > 0 && (
              <motion.div 
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="transfers-container"
              >
                <h3 style={{fontSize: '14px', marginBottom: '5px'}}>Recent Activity</h3>
                {transfers.map((transfer, idx) => (
                  <div key={idx} className="transfer-item">
                    <div className="transfer-header">
                      <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        {transfer.type === 'upload' ? <Send size={14} color="#8b5cf6" /> : <HardDriveDownload size={14} color="#10b981" />}
                        <span className="transfer-name">{transfer.fileName}</span>
                      </div>
                      <span className="transfer-status">
                        {transfer.status === 'complete' ? <CheckCircle size={14} color="#10b981" /> : 
                         transfer.status === 'error' ? <XCircle size={14} color="#ef4444" /> : 
                         `${transfer.progress}%`}
                      </span>
                    </div>
                    {transfer.status !== 'complete' && transfer.status !== 'error' && (
                      <div className="progress-bar-container">
                        <div className="progress-bar" style={{width: `${transfer.progress}%`}}></div>
                      </div>
                    )}
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

export default App;
