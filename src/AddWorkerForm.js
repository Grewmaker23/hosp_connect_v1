// src/AddWorkerForm.js
import React, { useState } from 'react';
import { db } from './firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import './App.css';

const AddWorkerForm = () => {
    const [fullName, setFullName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [skills, setSkills] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');

        try {
            await addDoc(collection(db, 'users'), {
                fullName,
                phoneNumber,
                skills: skills.split(',').map(s => s.trim()),
                isMigrantWorker: true,
                role: 'patient',
                createdAt: serverTimestamp(),
            });
            setMessage('Worker added successfully!');
            setFullName('');
            setPhoneNumber('');
            setSkills('');
        } catch (error) {
            console.error("Error adding worker: ", error);
            setMessage('Error adding worker. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-card">
            <h3 className="section-title">Add New Migrant Worker</h3>
            <form onSubmit={handleSubmit} className="auth-form">
                <input
                    type="text"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                />
                <input
                    type="tel"
                    placeholder="Phone Number"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                />
                <input
                    type="text"
                    placeholder="Skills (e.g., Mason, Carpenter, Electrician)"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    required
                />
                <button type="submit" disabled={loading}>
                    {loading ? 'Adding...' : 'Add Worker'}
                </button>
                {message && <p style={{ textAlign: 'center', color: message.includes('Error') ? '#ff4d4d' : '#4CAF50' }}>{message}</p>}
            </form>
        </div>
    );
};

export default AddWorkerForm;