// src/LaundryDashboard.js
import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, setDoc, getDocs, updateDoc, doc, query, serverTimestamp } from 'firebase/firestore';
import './App.css';

const LaundryDashboard = ({ user }) => {
    // Hardcoded Item Types for consistency
    const itemTypes = ['Bedsheet', 'Pillow Cover', 'Patient Gown', 'Doctor Scrubs', 'Towel'];
    
    const [laundryItems, setLaundryItems] = useState([]);
    const [loading, setLoading] = useState(true);

    // Fetch or Initialize Laundry Data
    const fetchLaundryData = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, 'laundryInventory'));
            const snapshot = await getDocs(q);
            
            // If empty, OR if we want to ensure all items exist, we run initialization
            // The new check logic ensures we don't create duplicates
            if (snapshot.empty || snapshot.docs.length < itemTypes.length) {
                await initializeDefaults(snapshot);
            } else {
                // Just map the data if it exists
                const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                // Sort alphabetically for display
                items.sort((a, b) => a.itemName.localeCompare(b.itemName));
                setLaundryItems(items);
            }
        } catch (error) {
            console.error("Error fetching laundry:", error);
        }
        setLoading(false);
    };

    // NEW: Robust Initialization Function
    const initializeDefaults = async (snapshot) => {
        const existingIds = snapshot.docs.map(doc => doc.id);
        
        for (const item of itemTypes) {
            // ONLY create if it doesn't exist yet
            // We use the 'item' name itself as the ID to prevent duplicates
            if (!existingIds.includes(item)) {
                await setDoc(doc(db, 'laundryInventory', item), {
                    itemName: item,
                    cleanCount: 50,
                    inWashCount: 0,
                    inUseCount: 0,
                    updatedAt: serverTimestamp()
                });
            }
        }
        // Re-fetch after initializing
        const newSnapshot = await getDocs(collection(db, 'laundryInventory'));
        const items = newSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        items.sort((a, b) => a.itemName.localeCompare(b.itemName));
        setLaundryItems(items);
    };

    useEffect(() => {
        fetchLaundryData();
    }, []);

    // Move Items Logic
    const handleMoveItem = async (id, currentData, action) => {
        const amountStr = prompt(`Enter quantity to move (${action}):`, "10");
        if (!amountStr) return;
        const amount = parseInt(amountStr);
        if (isNaN(amount) || amount <= 0) return alert("Please enter a valid number");
        
        let updateData = {};

        if (action === 'assignToWard') {
            if (currentData.cleanCount < amount) return alert("Not enough clean items!");
            updateData = { 
                cleanCount: currentData.cleanCount - amount,
                inUseCount: (currentData.inUseCount || 0) + amount 
            };
        } else if (action === 'sendToWash') {
            if (currentData.inUseCount < amount) return alert("Not enough used items to wash!");
            updateData = { 
                inUseCount: currentData.inUseCount - amount,
                inWashCount: (currentData.inWashCount || 0) + amount 
            };
        } else if (action === 'washCompleted') {
            if (currentData.inWashCount < amount) return alert("You can't retrieve more than what is in wash!");
            updateData = { 
                inWashCount: currentData.inWashCount - amount,
                cleanCount: currentData.cleanCount + amount 
            };
        }

        try {
            const itemRef = doc(db, 'laundryInventory', id);
            await updateDoc(itemRef, updateData);
            
            // Optimistic UI Update (updates screen immediately without waiting for re-fetch)
            setLaundryItems(prevItems => 
                prevItems.map(item => item.id === id ? { ...item, ...updateData } : item)
            );
        } catch (error) {
            console.error("Error updating laundry:", error);
            alert("Error updating data. Check console.");
        }
    };

    return (
        <div className="info-card">
            <h3 className="section-title">Linen & Laundry Tracker</h3>
            <p style={{marginBottom: '20px', color: '#a0aec0'}}>Manage the flow of hospital linen from Wards to Laundry and back.</p>

            {loading ? <p>Loading data...</p> : (
                <div className="table-responsive">
                    <table style={{width: '100%', borderCollapse: 'collapse', color: '#e2e8f0'}}>
                        <thead>
                            <tr style={{borderBottom: '2px solid #4a5568', textAlign: 'center'}}>
                                <th style={{textAlign: 'left', padding: '15px'}}>Item Name</th>
                                <th style={{padding: '15px', color: '#48bb78'}}>Clean (Store)</th>
                                <th style={{padding: '15px', color: '#ecc94b'}}>In Use (Wards)</th>
                                <th style={{padding: '15px', color: '#1193d4'}}>In Wash (Laundry)</th>
                                <th style={{padding: '15px'}}>Quick Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {laundryItems.map(item => (
                                <tr key={item.id} style={{borderBottom: '1px solid #2d3748', textAlign: 'center'}}>
                                    <td style={{textAlign: 'left', padding: '15px', fontWeight: 'bold'}}>{item.itemName}</td>
                                    
                                    <td style={{padding: '15px', fontSize: '1.2rem', fontWeight: 'bold'}}>{item.cleanCount}</td>
                                    <td style={{padding: '15px', fontSize: '1.2rem'}}>{item.inUseCount}</td>
                                    <td style={{padding: '15px', fontSize: '1.2rem'}}>{item.inWashCount}</td>
                                    
                                    <td style={{padding: '15px', display: 'flex', gap: '5px', justifyContent: 'center'}}>
                                        <button 
                                            title="Assign to Ward (Clean -> Use)"
                                            onClick={() => handleMoveItem(item.id, item, 'assignToWard')}
                                            style={{padding: '8px', backgroundColor: '#48bb78', border: 'none', borderRadius: '4px', cursor: 'pointer', color: 'white'}}
                                        >
                                            Give to Ward
                                        </button>
                                        <button 
                                            title="Send to Wash (Use -> Wash)"
                                            onClick={() => handleMoveItem(item.id, item, 'sendToWash')}
                                            style={{padding: '8px', backgroundColor: '#ecc94b', border: 'none', borderRadius: '4px', cursor: 'pointer', color: 'black'}}
                                        >
                                            Collect Dirty
                                        </button>
                                        <button 
                                            title="Wash Complete (Wash -> Clean)"
                                            onClick={() => handleMoveItem(item.id, item, 'washCompleted')}
                                            style={{padding: '8px', backgroundColor: '#1193d4', border: 'none', borderRadius: '4px', cursor: 'pointer', color: 'white'}}
                                        >
                                            Wash Done
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default LaundryDashboard;