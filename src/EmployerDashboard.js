// src/EmployerDashboard.js
import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { collection, query, where, getDocs } from "firebase/firestore";
import { signOut } from 'firebase/auth';
import AddWorkerForm from './AddWorkerForm';
import WorkerProfileView from './WorkerProfileView';
import './App.css';

const EmployerDashboard = ({ user }) => {
    const [workers, setWorkers] = useState([]);
    const [filteredWorkers, setFilteredWorkers] = useState([]);
    const [selectedWorker, setSelectedWorker] = useState(null);
    const [view, setView] = useState('list'); // 'list' or 'add'
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        const fetchWorkers = async () => {
            try {
                const q = query(collection(db, 'users'), where('isMigrantWorker', '==', true));
                const querySnapshot = await getDocs(q);
                const fetchedWorkers = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setWorkers(fetchedWorkers);
                setFilteredWorkers(fetchedWorkers);
            } catch (error) {
                console.error("Error fetching workers:", error);
            }
            setLoading(false);
        };
        fetchWorkers();
    }, []);

    useEffect(() => {
        const results = workers.filter(worker =>
            worker.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            worker.skills?.some(skill => skill.toLowerCase().includes(searchQuery.toLowerCase())) ||
            worker.address?.toLowerCase().includes(searchQuery.toLowerCase())
        );
        setFilteredWorkers(results);
    }, [searchQuery, workers]);

    const handleLogout = async () => {
        await signOut(auth);
    };

    if (loading) {
        return <div className="loading-spinner-overlay"><div className="loading-spinner"></div></div>;
    }

    return (
        <>
            <div className="dashboard-header">
                <div>
                    <h2>Employer Dashboard</h2>
                    <p style={{ color: '#a0aec0' }}>Welcome, {user.fullName}</p>
                </div>
                <button onClick={handleLogout}>Sign Out</button>
            </div>

            <div style={{ marginBottom: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <button 
                    onClick={() => setView('list')}
                    className={`tab-button ${view === 'list' ? 'active' : ''}`}
                >
                    View Workers
                </button>
                <button 
                    onClick={() => setView('add')}
                    className={`tab-button ${view === 'add' ? 'active' : ''}`}
                >
                    Add New Worker
                </button>
            </div>
            
            {view === 'list' ? (
                <div className="dashboard-layout">
                    <div className="info-card">
                        <h3 className="section-title">Migrant Workers ({filteredWorkers.length})</h3>
                        <input 
                            type="text" 
                            placeholder="Search by name, skill, or location..." 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="search-input"
                        />
                        <div className="records-list" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                            <ul>
                                {filteredWorkers.map(worker => (
                                    <li key={worker.id} onClick={() => setSelectedWorker(worker)} style={{ cursor: 'pointer', backgroundColor: selectedWorker?.id === worker.id ? '#1193d4' : '' }}>
                                        <p style={{ margin: 0, fontWeight: '600' }}>{worker.fullName}</p>
                                        {worker.skills && <p style={{ margin: 0, fontSize: '0.9rem', color: '#a0aec0' }}>Skills: {worker.skills.join(', ')}</p>}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                    <div>
                        {selectedWorker ? (
                            <WorkerProfileView worker={selectedWorker} />
                        ) : (
                            <div className="info-card" style={{ textAlign: 'center', padding: '4rem', height: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <p style={{ color: '#a0aec0' }}>Select a worker from the list to view their profile.</p>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <AddWorkerForm />
            )}
        </>
    );
};

export default EmployerDashboard;