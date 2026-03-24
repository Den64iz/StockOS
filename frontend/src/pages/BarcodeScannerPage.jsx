import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Keyboard,
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ScanBarcode,
  Clock,
  Image as ImageIcon,
  Aperture,
  RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../components/ToastProvider';
import SaleModal from '../components/SaleModal';

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 1000;
    osc.type = 'sine';
    gain.gain.value = 0.3;
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Audio not available
  }
}

export default function BarcodeScannerPage() {
  const { showToast } = useToast();

  // Mode: 'webcam' | 'photo'
  const [mode, setMode] = useState('webcam');

  // Scanner state
  const [scanning, setScanning] = useState(false);
  const [detectedCode, setDetectedCode] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [lookupResult, setLookupResult] = useState(null); // { type: 'found'|'sold'|'notfound', product?, sale? }
  const [lookingUp, setLookingUp] = useState(false);
  const [recentScans, setRecentScans] = useState([]);

  // Sale modal
  const [saleProduct, setSaleProduct] = useState(null);

  // Hardware scanner (Datalogic Gryphon etc.) — keyboard wedge mode
  const [hardwareBarcode, setHardwareBarcode] = useState('');
  const scannerBufferRef = useRef('');
  const scannerTimerRef = useRef(null);

  // Webcam refs
  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);
  const cooldownRef = useRef(false);
  const lookupRef = useRef(null);

  // Webcam capture
  const canvasRef = useRef(null);
  const [captured, setCaptured] = useState(false);
  const [captureProcessing, setCaptureProcessing] = useState(false);

  // Photo upload
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  const dropRef = useRef(null);

  // Add to recent scans
  const addRecentScan = useCallback((barcode, status) => {
    setRecentScans((prev) => {
      const entry = { barcode, status, timestamp: new Date().toLocaleTimeString() };
      const next = [entry, ...prev];
      return next.slice(0, 10);
    });
  }, []);

  // Lookup barcode — uses a ref to avoid stale closures in webcam callback
  const lookupBarcode = useCallback(
    async (code) => {
      if (!code) return;
      const trimmed = code.trim();
      if (!trimmed) return;

      playBeep();
      setLookingUp(true);
      setLookupResult(null);

      try {
        const product = await api(`/products/barcode/${encodeURIComponent(trimmed)}`);
        if (product.status === 'sold') {
          setLookupResult({ type: 'sold', product });
          addRecentScan(trimmed, 'sold');
          showToast('Product already sold', 'warning');
        } else {
          setLookupResult({ type: 'found', product });
          addRecentScan(trimmed, 'found');
          setSaleProduct(product);
        }
      } catch (err) {
        if (err.message && err.message.includes('404')) {
          setLookupResult({ type: 'notfound', barcode: trimmed });
          addRecentScan(trimmed, 'notfound');
          showToast('Product not in inventory', 'error');
        } else {
          setLookupResult({ type: 'notfound', barcode: trimmed });
          addRecentScan(trimmed, 'notfound');
          showToast(err.message || 'Lookup failed', 'error');
        }
      } finally {
        setLookingUp(false);
      }
    },
    [addRecentScan, showToast]
  );

  // Keep ref in sync so webcam callback always calls latest version
  useEffect(() => {
    lookupRef.current = lookupBarcode;
  }, [lookupBarcode]);

  // Hardware barcode scanner listener (keyboard wedge mode)
  // Detects rapid keystrokes (faster than human typing) followed by Enter
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Skip if user is focused on an input/textarea
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Enter') {
        const code = scannerBufferRef.current.trim();
        if (code.length >= 4) {
          e.preventDefault();
          setHardwareBarcode(code);
          setDetectedCode(code);
          if (lookupRef.current) lookupRef.current(code);
        }
        scannerBufferRef.current = '';
        clearTimeout(scannerTimerRef.current);
        return;
      }

      // Only collect printable single chars
      if (e.key.length === 1) {
        scannerBufferRef.current += e.key;

        // Reset buffer after 100ms of no input (human typing is ~200ms+ between keys)
        clearTimeout(scannerTimerRef.current);
        scannerTimerRef.current = setTimeout(() => {
          scannerBufferRef.current = '';
        }, 100);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(scannerTimerRef.current);
    };
  }, []);

  // Webcam scanner
  useEffect(() => {
    if (mode !== 'webcam') {
      // Cleanup when switching away from webcam
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
        codeReaderRef.current = null;
      }
      setScanning(false);
      return;
    }

    let mounted = true;

    const startScanner = async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/library');
        const codeReader = new BrowserMultiFormatReader();
        codeReaderRef.current = codeReader;

        if (!videoRef.current || !mounted) return;

        setScanning(true);
        codeReader.decodeFromVideoDevice(undefined, videoRef.current, (result, err) => {
          if (!mounted) return;
          if (result && !cooldownRef.current) {
            const text = result.getText();
            cooldownRef.current = true;
            setDetectedCode(text);
            if (lookupRef.current) lookupRef.current(text);
            setTimeout(() => {
              cooldownRef.current = false;
            }, 2000);
          }
        });
      } catch (err) {
        if (mounted) {
          showToast('Failed to start camera. Check permissions.', 'error');
          setScanning(false);
        }
      }
    };

    startScanner();

    return () => {
      mounted = false;
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
        codeReaderRef.current = null;
      }
    };
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Photo processing
  const processPhoto = useCallback(
    async (file) => {
      setPhotoProcessing(true);
      setDetectedCode('');
      setPreviewUrl(URL.createObjectURL(file));

      let found = false;

      // OCR — crop to left 65% of image (barcode side, skip price on right), then read digits
      try {
        // Crop image to left side where barcode is
        const img = new Image();
        await new Promise((resolve) => {
          img.onload = resolve;
          img.src = URL.createObjectURL(file);
        });
        const canvas = document.createElement('canvas');
        const cropWidth = Math.floor(img.naturalWidth * 0.65);
        canvas.width = cropWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, cropWidth, img.naturalHeight, 0, 0, cropWidth, img.naturalHeight);
        const croppedBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        await worker.setParameters({
          tessedit_char_whitelist: '0123456789',
        });
        const {
          data: { text },
        } = await worker.recognize(croppedBlob);
        await worker.terminate();

        // Get all digit sequences
        const allDigits = text.replace(/[^0-9]/g, '');

        // Grab the last 5 digits (the unique part) and prepend 50000000
        const shortMatch = allDigits.match(/\d{3,5}$/);
        if (shortMatch) {
          const suffix = shortMatch[0].slice(-5).padStart(5, '0');
          setDetectedCode('50000000' + suffix);
          found = true;
        }
      } catch {
        // OCR failed
      }

      if (!found) {
        showToast('Could not detect a barcode in this image', 'warning');
      }

      setPhotoProcessing(false);
    },
    [showToast]
  );

  // Capture frame from webcam and run barcode detection
  const captureFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    setCaptured(true);
    setCaptureProcessing(true);
    setDetectedCode('');

    if (codeReaderRef.current) {
      codeReaderRef.current.reset();
    }

    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      if (blob) {
        const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' });
        await processPhoto(file);
      }
    } catch {
      // ignore
    } finally {
      setCaptureProcessing(false);
    }
  }, [processPhoto]);

  // Resume live webcam scanning
  const resumeWebcam = useCallback(async () => {
    setCaptured(false);
    setDetectedCode('');
    setLookupResult(null);

    try {
      const { BrowserMultiFormatReader } = await import('@zxing/library');
      const codeReader = new BrowserMultiFormatReader();
      codeReaderRef.current = codeReader;

      if (!videoRef.current) return;
      setScanning(true);
      codeReader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
        if (result && !cooldownRef.current) {
          const text = result.getText();
          cooldownRef.current = true;
          setDetectedCode(text);
          if (lookupRef.current) lookupRef.current(text);
          setTimeout(() => { cooldownRef.current = false; }, 2000);
        }
      });
    } catch {
      setScanning(false);
    }
  }, []);

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.add('border-accent');
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.remove('border-accent');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.remove('border-accent');
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.match(/^image\/(jpeg|png|webp)$/)
    );
    if (files.length > 0) processPhoto(files[0]);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) processPhoto(files[0]);
    e.target.value = '';
  };

  // Manual input
  const handleManualLookup = () => {
    if (manualInput.trim()) {
      lookupBarcode(manualInput.trim());
      setManualInput('');
    }
  };

  const handleManualKeyDown = (e) => {
    if (e.key === 'Enter') handleManualLookup();
  };

  const handleSold = () => {
    setSaleProduct(null);
    setLookupResult(null);
  };

  const statusColor = (status) => {
    switch (status) {
      case 'found':
        return 'text-accent2';
      case 'sold':
        return 'text-amber-400';
      case 'notfound':
        return 'text-accent3';
      default:
        return 'text-text3';
    }
  };

  const StatusIcon = ({ status }) => {
    switch (status) {
      case 'found':
        return <CheckCircle size={14} className="text-accent2" />;
      case 'sold':
        return <AlertTriangle size={14} className="text-amber-400" />;
      case 'notfound':
        return <XCircle size={14} className="text-accent3" />;
      default:
        return null;
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <ScanBarcode size={24} className="text-accent" />
        <h1 className="text-xl font-bold text-text">Barcode Scanner</h1>
      </div>

      <div className="flex flex-col lg:flex-row gap-5">
        {/* Scanner area - 2/3 */}
        <div className="flex-1 lg:w-2/3 space-y-4">
          {/* Mode toggle */}
          <div className="flex rounded-lg overflow-hidden border border-border w-fit">
            <button
              onClick={() => setMode('webcam')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                mode === 'webcam'
                  ? 'bg-accent text-black'
                  : 'bg-surface2 text-text2 hover:bg-surface3'
              }`}
            >
              <Camera size={16} />
              Webcam
            </button>
            <button
              onClick={() => setMode('photo')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                mode === 'photo'
                  ? 'bg-accent text-black'
                  : 'bg-surface2 text-text2 hover:bg-surface3'
              }`}
            >
              <ImageIcon size={16} />
              Photo Upload
            </button>
          </div>

          {/* Hardware scanner indicator */}
          <div className="bg-surface border border-border rounded-xl p-3 flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-accent2 animate-pulse" />
            <div className="flex-1">
              <p className="text-sm text-text font-medium">Datalogic / USB Scanner Ready</p>
              <p className="text-xs text-text3">Scan any barcode — it will be detected automatically</p>
            </div>
            {hardwareBarcode && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-text3">Last:</span>
                <span className="font-mono text-sm text-accent">{hardwareBarcode}</span>
              </div>
            )}
          </div>

          {/* Webcam mode */}
          {mode === 'webcam' && (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="relative aspect-video bg-black flex items-center justify-center">
                <video
                  ref={videoRef}
                  className={`w-full h-full object-cover ${captured ? 'hidden' : ''}`}
                  muted
                  playsInline
                />
                <canvas
                  ref={canvasRef}
                  className={`w-full h-full object-contain ${captured ? '' : 'hidden'}`}
                />
                {!scanning && !captured && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                    <div className="text-center">
                      <Camera size={48} className="text-text3 mx-auto mb-3" />
                      <p className="text-text2 text-sm">Starting camera...</p>
                    </div>
                  </div>
                )}
                {/* Scan overlay */}
                {!captured && (
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-40 border-2 border-accent/50 rounded-lg">
                      <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-accent rounded-tl-lg" />
                      <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-accent rounded-tr-lg" />
                      <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-accent rounded-bl-lg" />
                      <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-accent rounded-br-lg" />
                    </div>
                  </div>
                )}
              </div>
              {/* Capture / Resume buttons */}
              <div className="px-4 py-3 bg-surface2 border-t border-border">
                {!captured ? (
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-text3">Auto-scanning... or capture a frame manually:</p>
                    <button
                      onClick={captureFrame}
                      disabled={!scanning}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors disabled:opacity-50"
                    >
                      <Aperture size={16} />
                      Capture
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {captureProcessing && (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                        <span className="text-sm text-text2">Detecting barcode...</span>
                      </div>
                    )}
                    {!captureProcessing && detectedCode && (
                      <div className="flex items-center gap-3">
                        <CheckCircle size={16} className="text-accent2 flex-shrink-0" />
                        <span className="text-sm text-text2 flex-shrink-0">Detected:</span>
                        <input
                          type="text"
                          value={detectedCode}
                          onChange={(e) => setDetectedCode(e.target.value)}
                          className="font-mono text-sm text-text font-medium bg-surface border border-border rounded px-2 py-1 flex-1 focus:outline-none focus:border-accent/50"
                        />
                        <button
                          onClick={() => lookupBarcode(detectedCode)}
                          disabled={lookingUp || !detectedCode.trim()}
                          className="px-3 py-1.5 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors disabled:opacity-50 flex-shrink-0"
                        >
                          {lookingUp ? 'Looking up...' : 'Lookup'}
                        </button>
                      </div>
                    )}
                    {!captureProcessing && !detectedCode && (
                      <p className="text-sm text-text3">No barcode detected in this frame.</p>
                    )}
                    <button
                      onClick={resumeWebcam}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface3 text-text2 text-sm font-medium hover:bg-surface3/80 transition-colors"
                    >
                      <RotateCcw size={14} />
                      Resume Camera
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Photo mode */}
          {mode === 'photo' && (
            <div className="space-y-4">
              <div
                ref={dropRef}
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className="bg-surface border-2 border-dashed border-border rounded-xl p-10 text-center transition-colors cursor-pointer hover:border-text3"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={40} className="text-text3 mx-auto mb-3" />
                <p className="text-text2 mb-1">
                  Drag & drop a barcode image here
                </p>
                <p className="text-text3 text-sm">
                  or click to browse (JPEG, PNG, WebP)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {photoProcessing && (
                <div className="bg-surface border border-border rounded-xl p-6 text-center">
                  <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-text2 text-sm">Processing image...</p>
                </div>
              )}

              {previewUrl && !photoProcessing && (
                <div className="bg-surface border border-border rounded-xl overflow-hidden">
                  <img
                    src={previewUrl}
                    alt="Uploaded barcode"
                    className="w-full max-h-64 object-contain bg-black"
                  />
                  {detectedCode && (
                    <div className="px-4 py-3 bg-surface2 border-t border-border flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-1">
                        <CheckCircle size={16} className="text-accent2 flex-shrink-0" />
                        <span className="text-sm text-text2 flex-shrink-0">Detected:</span>
                        <input
                          type="text"
                          value={detectedCode}
                          onChange={(e) => setDetectedCode(e.target.value)}
                          className="font-mono text-sm text-text font-medium bg-surface border border-border rounded px-2 py-1 flex-1 focus:outline-none focus:border-accent/50"
                        />
                      </div>
                      <button
                        onClick={() => lookupBarcode(detectedCode)}
                        disabled={lookingUp || !detectedCode.trim()}
                        className="px-3 py-1.5 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors disabled:opacity-50 flex-shrink-0"
                      >
                        {lookingUp ? 'Looking up...' : 'Confirm & Lookup'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Manual input */}
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Keyboard size={16} className="text-text3" />
              <span className="text-sm text-text2 font-medium">Manual Input</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                onKeyDown={handleManualKeyDown}
                placeholder="Enter barcode number..."
                className="flex-1 px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50 font-mono"
              />
              <button
                onClick={handleManualLookup}
                disabled={!manualInput.trim() || lookingUp}
                className="px-4 py-2 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Search size={16} />
                Lookup
              </button>
            </div>
          </div>

          {/* Lookup result */}
          {lookupResult && (
            <div
              className={`bg-surface border rounded-xl p-5 ${
                lookupResult.type === 'found'
                  ? 'border-accent2/30'
                  : lookupResult.type === 'sold'
                  ? 'border-amber-400/30'
                  : 'border-accent3/30'
              }`}
            >
              {lookupResult.type === 'found' && lookupResult.product && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle size={18} className="text-accent2" />
                    <span className="text-accent2 font-medium text-sm">Product Found - Available</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <span className="text-text3">Barcode:</span>{' '}
                      <span className="text-text font-mono">{lookupResult.product.barkod}</span>
                    </div>
                    <div>
                      <span className="text-text3">Model:</span>{' '}
                      <span className="text-text">{lookupResult.product.model}</span>
                    </div>
                    <div>
                      <span className="text-text3">Type:</span>{' '}
                      <span className="text-text">{lookupResult.product.tipi}</span>
                    </div>
                    <div>
                      <span className="text-text3">Price:</span>{' '}
                      <span className="text-accent font-mono">
                        ${Number(lookupResult.product.satis_fiyati || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {lookupResult.type === 'sold' && lookupResult.product && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle size={18} className="text-amber-400" />
                    <span className="text-amber-400 font-medium text-sm">Already Sold</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <span className="text-text3">Barcode:</span>{' '}
                      <span className="text-text font-mono">{lookupResult.product.barkod}</span>
                    </div>
                    <div>
                      <span className="text-text3">Model:</span>{' '}
                      <span className="text-text">{lookupResult.product.model}</span>
                    </div>
                    {lookupResult.product.sale && (
                      <>
                        <div>
                          <span className="text-text3">Sold at:</span>{' '}
                          <span className="text-text">
                            {lookupResult.product.sale.shop_name || '-'}
                          </span>
                        </div>
                        <div>
                          <span className="text-text3">Sale price:</span>{' '}
                          <span className="text-accent font-mono">
                            ${Number(lookupResult.product.sale.sale_price_usd || 0).toFixed(2)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {lookupResult.type === 'notfound' && (
                <div className="flex items-center gap-3">
                  <XCircle size={18} className="text-accent3" />
                  <div>
                    <p className="text-accent3 font-medium text-sm">Not in Inventory</p>
                    <p className="text-text3 text-xs mt-0.5">
                      Barcode <span className="font-mono">{lookupResult.barcode}</span> was not
                      found in the database.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent scans - 1/3 */}
        <div className="lg:w-1/3">
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-4">
              <Clock size={16} className="text-text3" />
              <span className="text-sm font-medium text-text">Recent Scans</span>
              {recentScans.length > 0 && (
                <span className="text-xs text-text3 ml-auto">{recentScans.length}</span>
              )}
            </div>

            {recentScans.length === 0 ? (
              <div className="py-8 text-center">
                <ScanBarcode size={32} className="text-text3 mx-auto mb-2" />
                <p className="text-text3 text-xs">No scans yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentScans.map((scan, i) => (
                  <div
                    key={`${scan.barcode}-${scan.timestamp}-${i}`}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-surface2"
                  >
                    <StatusIcon status={scan.status} />
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-xs text-text truncate">{scan.barcode}</p>
                      <p className="text-[10px] text-text3">{scan.timestamp}</p>
                    </div>
                    <span
                      className={`text-[10px] font-medium capitalize ${statusColor(scan.status)}`}
                    >
                      {scan.status === 'notfound' ? 'Not Found' : scan.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sale Modal */}
      <SaleModal
        open={!!saleProduct}
        product={saleProduct}
        onClose={() => setSaleProduct(null)}
        onSold={handleSold}
      />
    </div>
  );
}
