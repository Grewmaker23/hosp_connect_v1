// src/CSSDDashboard.js
import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, addDoc, getDocs, updateDoc, doc, query, where, orderBy, serverTimestamp } from 'firebase/firestore';
import './App.css';

const CSSDDashboard = ({ user }) => {
    const [machines, setMachines] = useState([]);
    const [surgicalSets, setSurgicalSets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('monitor'); // 'monitor' or 'inventory'

    // Form State for new Instrument Sets
    const [newSetName, setNewSetName] = useState('');

    // 1. Initialize Machines (Run once to set up if empty)
    const initializeMachines = async () => {
        const machineList = [
            { name: 'Autoclave 01', type: 'Steam', status: 'Idle' },
            { name: 'Autoclave 02', type: 'Steam', status: 'Idle' },
            { name: 'ETO Sterilizer 01', type: 'Gas', status: 'Idle' }
        ];

        const q = query(collection(db, 'cssdMachines'));
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            // Create default machines
            for (const m of machineList) {
                await addDoc(collection(db, 'cssdMachines'), m);
            }
            fetchData();
        }
    };

    // 2. Fetch Data
    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch Machines
            const mQuery = query(collection(db, 'cssdMachines'), orderBy('name'));
            const mSnap = await getDocs(mQuery);
            setMachines(mSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

            // Fetch Surgical Sets
            const sQuery = query(collection(db, 'surgicalInventory'), orderBy('lastUpdated', 'desc'));
            const sSnap = await getDocs(sQuery);
            setSurgicalSets(sSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        } catch (error) {
            console.error("Error fetching CSSD data:", error);
        }
        setLoading(false);
    };

    useEffect(() => {
        initializeMachines();
        fetchData();
    }, []);

    // 3. Actions

    // Start a Machine Cycle
    const handleStartCycle = async (machineId, machineName) => {
        // Find 'Dirty' sets to load
        const dirtySets = surgicalSets.filter(s => s.status === 'Dirty');
        
        if (dirtySets.length === 0) {
            alert("No dirty sets available to sterilize!");
            return;
        }

        // Simple prompt to pick a set (in a real app, you'd use a multi-select modal)
        const setNames = dirtySets.map((s, i) => `${i + 1}. ${s.setName}`).join('\n');
        const selection = prompt(`Enter the number of the set to load into ${machineName}:\n${setNames}`);
        
        const index = parseInt(selection) - 1;
        if (isNaN(index) || index < 0 || index >= dirtySets.length) return;

        const selectedSet = dirtySets[index];

        try {
            // Update Machine to 'Running'
            await updateDoc(doc(db, 'cssdMachines', machineId), {
                status: 'Running',
                currentLoad: selectedSet.setName,
                startTime: serverTimestamp()
            });

            // Update Set to 'In Sterilization'
            await updateDoc(doc(db, 'surgicalInventory', selectedSet.id), {
                status: 'In Sterilization',
                location: machineName,
                lastUpdated: serverTimestamp()
            });

            fetchData();
        } catch (error) {
            console.error("Error starting cycle:", error);
        }
    };

    // Stop/Finish Cycle
    const handleFinishCycle = async (machine) => {
        if (!window.confirm(`Is the cycle for ${machine.name} complete?`)) return;

        try {
            // Find the set currently inside
            const setInMachine = surgicalSets.find(s => s.location === machine.name && s.status === 'In Sterilization');

            // Set Machine to Idle
            await updateDoc(doc(db, 'cssdMachines', machine.id), {
                status: 'Idle',
                currentLoad: null,
                startTime: null
            });

            // Set Instrument to Sterile
            if (setInMachine) {
                await updateDoc(doc(db, 'surgicalInventory', setInMachine.id), {
                    status: 'Sterile',
                    location: 'CSSD Storage',
                    lastUpdated: serverTimestamp()
                });
            }

            fetchData();
        } catch (error) {
            console.error("Error finishing cycle:", error);
        }
    };

    // Toggle Maintenance
    const toggleMaintenance = async (machine) => {
        const newStatus = machine.status === 'Maintenance' ? 'Idle' : 'Maintenance';
        await updateDoc(doc(db, 'cssdMachines', machine.id), { status: newStatus });
        fetchData();
    };

    // Create New Set (Inventory Management)
    const handleAddSet = async (e) => {
        e.preventDefault();
        if (!newSetName) return;
        await addDoc(collection(db, 'surgicalInventory'), {
            setName: newSetName,
            status: 'Dirty', // Default status for new items usually requires cleaning
            location: 'Receiving',
            lastUpdated: serverTimestamp()
        });
        setNewSetName('');
        fetchData();
    };

    // Quick Action: Mark Sterile Set as Used (Dirty)
    const markAsDirty = async (id) => {
        if (!window.confirm("Mark this set as used/dirty?")) return;
        await updateDoc(doc(db, 'surgicalInventory', id), {
            status: 'Dirty',
            location: 'Receiving',
            lastUpdated: serverTimestamp()
        });
        fetchData();
    };

    return (
        <div className="dashboard-layout">
            <div className="dashboard-header" style={{marginBottom: '1rem', borderBottom: 'none'}}>
                <div style={{display: 'flex', gap: '10px'}}>
                    <button 
                        className={`tab-button ${activeTab === 'monitor' ? 'active' : ''}`}
                        onClick={() => setActiveTab('monitor')}
                    >
                        Machine Monitor
                    </button>
                    <button 
                        className={`tab-button ${activeTab === 'inventory' ? 'active' : ''}`}
                        onClick={() => setActiveTab('inventory')}
                    >
                        Instrument Tracking
                    </button>
                </div>
            </div>

            {loading ? <div className="loading-spinner"></div> : (
                <>
                    {/* VIEW 1: MACHINE MONITOR */}
                    {activeTab === 'monitor' && (
                        <div className="kpi-grid">
                            {machines.map(machine => (
                                <div key={machine.id} className="kpi-card" style={{
                                    borderLeft: `5px solid ${
                                        machine.status === 'Running' ? '#ecc94b' : 
                                        machine.status === 'Idle' ? '#48bb78' : '#e53e3e'
                                    }`
                                }}>
                                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                                        <h4>{machine.name}</h4>
                                        <span style={{
                                            fontSize: '0.8rem', 
                                            padding: '2px 6px', 
                                            borderRadius: '4px',
                                            backgroundColor: machine.type === 'Steam' ? '#2b6cb0' : '#805ad5',
                                            color: 'white'
                                        }}>
                                            {machine.type}
                                        </span>
                                    </div>
                                    
                                    <p className="kpi-number" style={{fontSize: '1.5rem', margin: '10px 0'}}>
                                        {machine.status}
                                    </p>

                                    {machine.status === 'Running' && (
                                        <div style={{marginBottom: '15px'}}>
                                            <p style={{color: '#a0aec0', fontSize: '0.9rem'}}>Processing:</p>
                                            <p style={{fontWeight: 'bold'}}>{machine.currentLoad || 'Unknown Set'}</p>
                                        </div>
                                    )}

                                    <div style={{display: 'flex', gap: '5px', marginTop: '10px'}}>
                                        {machine.status === 'Idle' && (
                                            <button 
                                                onClick={() => handleStartCycle(machine.id, machine.name)}
                                                style={{flex: 1, padding: '8px', backgroundColor: '#1193d4', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer'}}
                                            >
                                                Start Cycle
                                            </button>
                                        )}
                                        {machine.status === 'Running' && (
                                            <button 
                                                onClick={() => handleFinishCycle(machine)}
                                                style={{flex: 1, padding: '8px', backgroundColor: '#48bb78', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer'}}
                                            >
                                                Finish
                                            </button>
                                        )}
                                        <button 
                                            onClick={() => toggleMaintenance(machine)}
                                            style={{padding: '8px', backgroundColor: '#4a5568', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer'}}
                                            title="Toggle Maintenance"
                                        >
                                            ⚙️
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* VIEW 2: INSTRUMENT TRACKING */}
                    {activeTab === 'inventory' && (
                        <div style={{display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px'}}>
                            
                            {/* Left: Add New Set */}
                            <div className="form-card">
                                <h3 className="section-title">Register New Set</h3>
                                <form onSubmit={handleAddSet}>
                                    <label>Set Name (e.g., Hernia Kit A)</label>
                                    <input 
                                        type="text" 
                                        value={newSetName} 
                                        onChange={(e) => setNewSetName(e.target.value)} 
                                        required 
                                    />
                                    <button type="submit">Add to Inventory</button>
                                </form>
                            </div>

                            {/* Right: List */}
                            <div className="info-card">
                                <h3 className="section-title">Surgical Sets Status</h3>
                                <div className="table-responsive">
                                    <table style={{width: '100%', borderCollapse: 'collapse', color: '#e2e8f0'}}>
                                        <thead>
                                            <tr style={{borderBottom: '1px solid #4a5568', textAlign: 'left'}}>
                                                <th style={{padding: '10px'}}>Set Name</th>
                                                <th style={{padding: '10px'}}>Status</th>
                                                <th style={{padding: '10px'}}>Location</th>
                                                <th style={{padding: '10px'}}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {surgicalSets.map(set => (
                                                <tr key={set.id} style={{borderBottom: '1px solid #2d3748'}}>
                                                    <td style={{padding: '10px', fontWeight: 'bold'}}>{set.setName}</td>
                                                    <td style={{padding: '10px'}}>
                                                        <span style={{
                                                            padding: '4px 8px', borderRadius: '12px', fontSize: '0.85rem',
                                                            backgroundColor: 
                                                                set.status === 'Sterile' ? '#48bb78' : 
                                                                set.status === 'Dirty' ? '#e53e3e' : 
                                                                set.status === 'In Sterilization' ? '#ecc94b' : '#4a5568',
                                                            color: set.status === 'In Sterilization' ? 'black' : 'white'
                                                        }}>
                                                            {set.status}
                                                        </span>
                                                    </td>
                                                    <td style={{padding: '10px', color: '#a0aec0'}}>{set.location}</td>
                                                    <td style={{padding: '10px'}}>
                                                        {set.status === 'Sterile' && (
                                                            <button 
                                                                onClick={() => markAsDirty(set.id)}
                                                                style={{fontSize: '0.8rem', padding: '4px 8px', backgroundColor: '#e53e3e', border: 'none', borderRadius: '4px', color: 'white', cursor: 'pointer'}}
                                                            >
                                                                Mark Used
                                                            </button>
                                                        )}
                                                        {set.status === 'Dirty' && (
                                                            <span style={{fontSize: '0.8rem', color: '#ecc94b'}}>Ready for Autoclave</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default CSSDDashboard;