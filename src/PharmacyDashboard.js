// src/PharmacyDashboard.js
import React, { useState, useEffect, useRef } from 'react';
import { db } from './firebase';
import { collection, getDocs, updateDoc, doc, query, where, orderBy } from 'firebase/firestore';

const PharmacyDashboard = ({ user }) => {
    const [activeTab, setActiveTab] = useState('queue'); // 'queue', 'history', 'inventory'
    
    // DATA STATES
    const [inventory, setInventory] = useState([]);
    const [prescriptions, setPrescriptions] = useState([]); 
    const [dispensedHistory, setDispensedHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // BARCODE STATES
    const [barcodeInput, setBarcodeInput] = useState('');
    const [scannedItem, setScannedItem] = useState(null); // The item currently found via scan
    const [isLinkingMode, setIsLinkingMode] = useState(false); // If true, we are linking a new barcode to a medicine
    const inputRef = useRef(null); // To keep focus on scanner input

    // 1. FETCH INVENTORY
    const fetchInventory = async () => {
        const q = query(collection(db, 'pharmacyInventory'), orderBy('name'));
        const snapshot = await getDocs(q);
        setInventory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    };

    // 2. FETCH PRESCRIPTIONS
    const fetchPrescriptions = async () => {
        const q = query(collection(db, 'healthRecords'), where('type', '==', 'Prescription'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        const allData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setPrescriptions(allData.filter(p => p.status !== 'Dispensed'));
        setDispensedHistory(allData.filter(p => p.status === 'Dispensed'));
    };

    useEffect(() => {
        setLoading(true);
        Promise.all([fetchInventory(), fetchPrescriptions()]).then(() => setLoading(false));
    }, []);

    // --- BARCODE LOGIC ---

    // Handle "Enter" key (which scanners send automatically)
    const handleBarcodeInput = async (e) => {
        if (e.key === 'Enter') {
            const code = barcodeInput.trim();
            if (!code) return;

            // 1. Search for Barcode in Inventory
            const foundItem = inventory.find(item => item.barcode === code);

            if (foundItem) {
                // Found! Show details
                setScannedItem(foundItem);
                setIsLinkingMode(false);
            } else {
                // Not Found! Ask to Link
                const linkIt = window.confirm(`Barcode "${code}" not found. Do you want to link it to an existing medicine?`);
                if (linkIt) {
                    setScannedItem({ barcode: code, isNew: true }); // Temp object
                    setIsLinkingMode(true);
                }
            }
            setBarcodeInput(''); // Clear input for next scan
        }
    };

    // Link a new barcode to an existing medicine
    const linkBarcodeToMedicine = async (medicineId) => {
        if (!scannedItem?.barcode) return;
        try {
            await updateDoc(doc(db, 'pharmacyInventory', medicineId), { barcode: scannedItem.barcode });
            alert("Barcode Linked Successfully!");
            setIsLinkingMode(false);
            setScannedItem(null);
            fetchInventory();
        } catch(e) { alert("Error linking barcode"); }
    };

    // Modify Stock (Dispense/Restock) for Scanned Item
    const modifyStock = async (amount) => {
        if (!scannedItem || !scannedItem.id) return;
        
        const newQty = parseInt(scannedItem.quantity) + parseInt(amount);
        if (newQty < 0) return alert("Insufficient Stock!");

        await updateDoc(doc(db, 'pharmacyInventory', scannedItem.id), { quantity: newQty });
        
        // Update local UI immediately
        setScannedItem(prev => ({ ...prev, quantity: newQty }));
        fetchInventory(); // Refresh background list
    };

    // --- STANDARD LOGIC ---
    const handleDispenseStock = async (id, currentQty) => {
        const amount = prompt("Enter quantity to dispense manually:");
        if (!amount) return;
        const newQty = currentQty - parseInt(amount);
        if (newQty < 0) return alert("Insufficient stock!");
        await updateDoc(doc(db, 'pharmacyInventory', id), { quantity: newQty });
        fetchInventory();
    };

    const fulfillPrescription = async (record) => {
        if (!window.confirm(`Dispense medicines for ${record.patientName}?`)) return;
        if (record.medicines && Array.isArray(record.medicines)) {
            for (const item of record.medicines) {
                const invItem = inventory.find(i => i.name === item.drug);
                if (invItem) {
                    const newQty = invItem.quantity - parseInt(item.qty || 0);
                    if (newQty >= 0) await updateDoc(doc(db, 'pharmacyInventory', invItem.id), { quantity: newQty });
                }
            }
        }
        await updateDoc(doc(db, 'healthRecords', record.id), { status: 'Dispensed' });
        fetchPrescriptions();
        fetchInventory();
    };

    const filteredItems = inventory.filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()));

    return (
        <div className="dashboard-layout">
            <header className="dashboard-header">
                <div><h2>Pharmacy Portal</h2><p>Staff: {user.fullName}</p></div>
            </header>
            
            <main style={{padding: '20px'}}>
                <div className="auth-tabs" style={{justifyContent: 'flex-start', marginBottom:'20px'}}>
                    <button onClick={() => setActiveTab('queue')} className={`auth-tab ${activeTab === 'queue' && 'active'}`}>Prescription Queue</button>
                    <button onClick={() => setActiveTab('history')} className={`auth-tab ${activeTab === 'history' && 'active'}`}>Dispensed History</button>
                    <button onClick={() => setActiveTab('inventory')} className={`auth-tab ${activeTab === 'inventory' && 'active'}`}>Inventory & Scanning</button>
                </div>

                {activeTab === 'queue' && (
                    <div className="info-card">
                        <h3 className="section-title">Incoming Prescriptions</h3>
                        {prescriptions.length === 0 ? <p>No pending prescriptions.</p> : (
                            <div style={{display: 'grid', gap: '15px'}}>
                                {prescriptions.map(p => (
                                    <div key={p.id} style={{background: '#2d3748', padding: '15px', borderRadius: '8px', borderLeft: '4px solid #1193d4', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                                        <div>
                                            <h4 style={{margin: '0 0 5px 0'}}>{p.patientName} <span style={{fontSize:'0.8rem', color:'#a0aec0'}}>({new Date(p.createdAt?.toDate()).toLocaleDateString()})</span></h4>
                                            <p style={{margin: 0, color: '#ecc94b'}}>Dr. {p.doctorName}</p>
                                            <div style={{marginTop: '10px', fontSize: '0.9rem'}}>
                                                {p.medicines ? ( <ul style={{paddingLeft: '20px', margin: '5px 0'}}>{p.medicines.map((m, i) => ( <li key={i}><strong style={{color: '#90cdf4'}}>{m.drug}</strong> - {m.qty} units ({m.freq})</li> ))}</ul> ) : <p>{p.prescription}</p>}
                                            </div>
                                        </div>
                                        <button onClick={() => fulfillPrescription(p)} style={{background: '#48bb78', border: 'none', padding: '10px 20px', borderRadius: '5px', color: 'black', fontWeight: 'bold', cursor: 'pointer'}}>Dispense</button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'history' && (
                    <div className="info-card">
                        <h3 className="section-title">Dispensed Medicine Log</h3>
                        {dispensedHistory.length === 0 ? <p>No history found.</p> : (
                            <div className="table-responsive">
                                <table style={{width: '100%', color: '#e2e8f0', borderCollapse: 'collapse'}}>
                                    <thead><tr style={{textAlign: 'left', borderBottom: '1px solid #4a5568'}}><th style={{padding:'10px'}}>Date</th><th>Patient</th><th>Medicines</th><th>Status</th></tr></thead>
                                    <tbody>
                                        {dispensedHistory.map(p => (
                                            <tr key={p.id} style={{borderBottom: '1px solid #2d3748'}}>
                                                <td style={{padding:'10px'}}>{new Date(p.createdAt?.toDate()).toLocaleDateString()}</td>
                                                <td style={{fontWeight: 'bold'}}>{p.patientName}</td>
                                                <td>{p.medicines ? ( <div style={{fontSize: '0.85rem'}}>{p.medicines.map((m, i) => ( <span key={i} style={{display: 'block'}}>• {m.drug} ({m.qty})</span> ))}</div> ) : <small>{p.prescription}</small>}</td>
                                                <td><span style={{background: '#2b6cb0', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem'}}>Dispensed</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'inventory' && (
                    <div style={{display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px'}}>
                        
                        {/* LEFT: SCANNER AREA */}
                        <div className="info-card" style={{border: '2px solid #1193d4'}}>
                            <h3 className="section-title">📡 Barcode Scanner</h3>
                            <input 
                                ref={inputRef}
                                type="text" 
                                value={barcodeInput}
                                onChange={e => setBarcodeInput(e.target.value)}
                                onKeyDown={handleBarcodeInput}
                                placeholder="Scan item here..."
                                autoFocus
                                style={{width: '100%', padding: '15px', fontSize: '1.2rem', textAlign: 'center', borderRadius: '8px', border: 'none', marginBottom: '20px'}}
                            />

                            {/* SCANNED ITEM DISPLAY */}
                            {scannedItem && !scannedItem.isNew && (
                                <div style={{textAlign: 'center', background: '#2d3748', padding: '20px', borderRadius: '8px'}}>
                                    <h2 style={{color: '#48bb78', margin: 0}}>{scannedItem.name}</h2>
                                    <p style={{color: '#a0aec0'}}>Barcode: {scannedItem.barcode}</p>
                                    <h1 style={{fontSize: '3rem', margin: '10px 0'}}>{scannedItem.quantity}</h1>
                                    <p>Current Stock</p>
                                    <div style={{display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '20px'}}>
                                        <button onClick={() => modifyStock(-1)} style={{padding: '10px 20px', background: '#e53e3e', color: 'white', border: 'none', borderRadius: '5px', fontSize: '1.2rem'}}>- 1</button>
                                        <button onClick={() => modifyStock(1)} style={{padding: '10px 20px', background: '#48bb78', color: 'white', border: 'none', borderRadius: '5px', fontSize: '1.2rem'}}>+ 1</button>
                                    </div>
                                    <button onClick={() => setScannedItem(null)} style={{marginTop: '20px', background: 'transparent', border: '1px solid #718096', color: '#a0aec0', padding: '5px 10px', borderRadius: '4px'}}>Close</button>
                                </div>
                            )}

                            {/* LINKING MODE */}
                            {isLinkingMode && (
                                <div style={{background: '#744210', padding: '15px', borderRadius: '8px'}}>
                                    <h4 style={{color: '#ecc94b', marginTop: 0}}>Unknown Barcode: {scannedItem.barcode}</h4>
                                    <p>Select a medicine from the list on the right to link this barcode.</p>
                                    <button onClick={() => { setIsLinkingMode(false); setScannedItem(null); }} style={{background: '#555', border: 'none', padding: '5px 10px', color: 'white'}}>Cancel</button>
                                </div>
                            )}
                        </div>

                        {/* RIGHT: INVENTORY LIST */}
                        <div className="info-card">
                            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'20px'}}>
                                <h3 className="section-title">Inventory List</h3>
                                <input type="text" placeholder="Search Manual..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{padding:'8px', borderRadius:'4px'}} />
                            </div>
                            <div className="table-responsive">
                                <table style={{width: '100%', color: '#e2e8f0', borderCollapse: 'collapse'}}>
                                    <thead><tr style={{textAlign: 'left', borderBottom: '1px solid #4a5568'}}><th style={{padding:'10px'}}>Name</th><th>Barcode</th><th>Stock</th><th>Action</th></tr></thead>
                                    <tbody>
                                        {filteredItems.map(item => (
                                            <tr key={item.id} style={{borderBottom: '1px solid #2d3748', background: isLinkingMode ? '#2d3748' : 'transparent', cursor: isLinkingMode ? 'pointer' : 'default'}} onClick={() => isLinkingMode && linkBarcodeToMedicine(item.id)}>
                                                <td style={{padding:'10px', fontWeight:'bold'}}>
                                                    {item.name}
                                                    {isLinkingMode && <span style={{marginLeft: '10px', fontSize: '0.8rem', color: '#ecc94b'}}>Click to Link 🔗</span>}
                                                </td>
                                                <td>{item.barcode || <span style={{color: '#a0aec0', fontSize: '0.8rem'}}>--</span>}</td>
                                                <td><span style={{padding: '4px 8px', borderRadius:'4px', color:'black', fontSize:'0.8rem', backgroundColor: item.quantity < 20 ? '#f6e05e' : '#48bb78'}}>{item.quantity}</span></td>
                                                <td>{!isLinkingMode && <button onClick={() => handleDispenseStock(item.id, item.quantity)} style={{background:'#2b6cb0', color:'white', padding:'5px', borderRadius:'4px'}}>Adjust</button>}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};
export default PharmacyDashboard;