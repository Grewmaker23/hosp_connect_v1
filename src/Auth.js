// src/Auth.js
import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from './firebase';
import { RecaptchaVerifier, signInWithPhoneNumber, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp, collection, query, where, getDocs } from "firebase/firestore";

const Auth = () => {
    const [authView, setAuthView] = useState('login'); 
    const [activeTab, setActiveTab] = useState('doctorLogin');
    
    // Form States
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [confirmationResult, setConfirmationResult] = useState(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [error, setError] = useState('');
    
    // Department State (For Hospital Staff)
    const [department, setDepartment] = useState('');

    const recaptchaContainerRef = useRef(null);

    useEffect(() => {
        if (!window.recaptchaVerifier && recaptchaContainerRef.current) {
            window.recaptchaVerifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
                'size': 'invisible',
                'callback': (response) => {}
            });
        }
    }, [auth]);

    // --- HELPER: DETERMINE EXPECTED ROLE BASED ON TAB ---
    const getExpectedRole = () => {
        if (activeTab === 'doctorLogin') return 'doctor';
        if (activeTab === 'govLogin') return 'government';
        if (activeTab === 'staffLogin') return 'staff';
        return null;
    };

    const handlePatientLogin = (e) => {
        e.preventDefault();
        setError('');
        const appVerifier = window.recaptchaVerifier;
        signInWithPhoneNumber(auth, `+91${phone}`, appVerifier)
            .then(result => {
                setConfirmationResult(result);
            })
            .catch(err => {
                setError(`reCAPTCHA Error: ${err.message}`);
            });
    };

    const verifyOtp = async (e) => {
        e.preventDefault();
        setError('');
        if (!confirmationResult) return;
        try {
            const userCredential = await confirmationResult.confirm(otp);
            const user = userCredential.user;
            const userDocRef = doc(db, "users", user.uid);
            const userDocSnap = await getDoc(userDocRef);
            if (!userDocSnap.exists()) {
                await setDoc(userDocRef, {
                    role: "patient", 
                    phoneNumber: user.phoneNumber, 
                    createdAt: serverTimestamp(),
                    fullName: `Patient ${user.phoneNumber.slice(-4)}`
                });
            }
        } catch (err) { setError("Invalid OTP or error creating profile."); }
    };
    
    // --- UPDATED STRICT LOGIN HANDLER ---
    const handleEmailLogin = async (e) => {
        e.preventDefault();
        setError('');
        
        const expectedRole = getExpectedRole();

        try {
            // 1. Attempt Auth
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // 2. Check Profile Role
            const userDocRef = doc(db, "users", user.uid);
            const userDocSnap = await getDoc(userDocRef);

            if (userDocSnap.exists()) {
                const userData = userDocSnap.data();
                
                // 3. Strict Role Enforcement
                if (userData.role !== expectedRole) {
                    await auth.signOut(); // Immediate logout
                    setError(`Access Denied: This account is registered as '${userData.role}'. Please use the '${userData.role === 'staff' ? 'Hospital Staff' : userData.role}' login tab.`);
                    return;
                }
                // Login Successful - App.js listener will handle redirect
            } else {
                await auth.signOut();
                setError("User profile not found in database.");
            }

        } catch (err) { 
            if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
                setError("Invalid email or password.");
            } else {
                setError(err.message); 
            }
        }
    };

    const handleEmailSignUp = async (e) => {
        e.preventDefault();
        setError('');
        let userRole = 'doctor';
        
        if (email.endsWith('@gov.medex')) {
            userRole = 'government';
        } else if (activeTab === 'staffLogin') {
            userRole = 'staff';
        }

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            
            const userData = {
                role: userRole,
                email: user.email,
                fullName: fullName,
                createdAt: serverTimestamp()
            };

            // 1. LINK STAFF DEPARTMENTS
            if (userRole === 'staff') {
                userData.department = department;
            }

            // 2. AUTO-LINK DOCTOR ID FROM DIRECTORY
            if (userRole === 'doctor') {
                const q = query(collection(db, 'doctorDirectory'), where('contact.email', '==', email));
                const querySnapshot = await getDocs(q);
                
                if (!querySnapshot.empty) {
                    const docData = querySnapshot.docs[0].data();
                    userData.doctorId = docData.doctorId; 
                    userData.specialization = docData.specialization; 
                    console.log("Auto-linked to Doctor Directory ID:", docData.doctorId);
                }
            }

            await setDoc(doc(db, "users", user.uid), userData);
        } catch (err) { setError(err.message); }
    };

    const getTabTitle = () => {
        if (activeTab === 'doctorLogin') return 'Doctor';
        if (activeTab === 'govLogin') return 'Government';
        if (activeTab === 'staffLogin') return 'Hospital Staff';
        return '';
    };

    return (
        <div className="auth-page-container">
            <div ref={recaptchaContainerRef} id="recaptcha-container"></div>
            <div className="auth-card">
                <h1 style={{fontSize: '2rem', fontWeight: 'bold'}}>MedEx</h1>
                <p style={{color: '#a0aec0', marginTop: '0.5rem', marginBottom: '2rem', fontStyle: 'italic'}}>
                    Empowering Health, Connecting Lives.
                </p>
                
                <div className="auth-tabs">
                    <button onClick={() => { setActiveTab('doctorLogin'); setAuthView('login'); }} className={`auth-tab ${activeTab === 'doctorLogin' && 'active'}`}>Doctor</button>
                    <button onClick={() => { setActiveTab('patientLogin'); setAuthView('login'); }} className={`auth-tab ${activeTab === 'patientLogin' && 'active'}`}>Patient</button>
                    <button onClick={() => { setActiveTab('govLogin'); setAuthView('login'); }} className={`auth-tab ${activeTab === 'govLogin' && 'active'}`}>Government</button>
                    <button onClick={() => { setActiveTab('staffLogin'); setAuthView('login'); }} className={`auth-tab ${activeTab === 'staffLogin' && 'active'}`}>Hospital Staff</button>
                </div>

                {error && <p className="error-message">{error}</p>}

                {activeTab === 'patientLogin' && (
                    <form className="auth-form" onSubmit={!confirmationResult ? handlePatientLogin : verifyOtp}>
                        <h3>Patient Phone Login</h3>
                        {!confirmationResult ? (
                            <>
                                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Phone Number" required />
                                <button type="submit">Send OTP</button>
                            </>
                        ) : (
                            <>
                                <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter 6-digit OTP" required />
                                <button type="submit">Verify OTP & Login</button>
                            </>
                        )}
                    </form>
                )}

                {(activeTab === 'doctorLogin' || activeTab === 'govLogin' || activeTab === 'staffLogin') && (
                    <>
                        {authView === 'login' ? (
                            <form className="auth-form" onSubmit={handleEmailLogin}>
                                <h3>{getTabTitle()} Login</h3>
                                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
                                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
                                <button type="submit">Log In</button>
                                <p style={{textAlign: 'center', fontSize: '0.9rem', color: '#a0aec0', marginTop: '1rem'}}>
                                    Don't have an account? <span onClick={() => setAuthView('signup')} style={{color: '#1193d4', cursor: 'pointer', fontWeight: 'bold'}}>Sign Up</span>
                                </p>
                            </form>
                        ) : (
                            <form className="auth-form" onSubmit={handleEmailSignUp}>
                                <h3>New {getTabTitle()} Registration</h3>
                                
                                {activeTab === 'govLogin' && <p style={{fontSize: '0.8rem', textAlign: 'center', color: '#a0aec0'}}>Use an email ending in <strong style={{color: '#1193d4'}}>@gov.medex</strong></p>}
                                
                                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" required />
                                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
                                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />

                                {/* Department Selection for Staff */}
                                {activeTab === 'staffLogin' && (
                                    <select 
                                        value={department} 
                                        onChange={(e) => setDepartment(e.target.value)} 
                                        required
                                        style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #718096', backgroundColor: 'rgba(26, 32, 44, 0.8)', color: 'white' }}
                                    >
                                        <option value="">Select Department</option>
                                        <option value="Pharmacy">Pharmacy</option>
                                        <option value="Laundry">Laundry</option>
                                        <option value="CSSD">CSSD</option>
                                        <option value="Laboratory">Laboratory</option>
                                        <option value="Inventory">Inventory/Supplies</option>
                                        <option value="Admin">Administration</option>
                                    </select>
                                )}

                                <button type="submit">Sign Up</button>
                                <p style={{textAlign: 'center', fontSize: '0.9rem', color: '#a0aec0', marginTop: '1rem'}}>
                                    Already have an account? <span onClick={() => setAuthView('login')} style={{color: '#1193d4', cursor: 'pointer', fontWeight: 'bold'}}>Log In</span>
                                </p>
                            </form>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default Auth;