// src/App.js
import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import Auth from './Auth';
import Dashboard from './Dashboard';
import GovernmentDashboard from './GovernmentDashboard';
// import EmployerDashboard from './EmployerDashboard'; // REMOVED
import StaffDashboard from './StaffDashboard'; 
// import DataSeeder from './DataSeeder'; // Kept commented out for future use if needed
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // Fetch user profile to check role
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        if (userDoc.exists()) {
          setUserProfile(userDoc.data());
        }
      } else {
        setUser(null);
        setUserProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return <div className="loading-spinner-overlay"><div className="loading-spinner"></div></div>;
  }

  const renderDashboard = () => {
    if (!userProfile) return <Auth />;
    
    if (userProfile.role === 'government') {
      return <GovernmentDashboard user={userProfile} />;
    } 
    // Employer logic removed
    else if (userProfile.role === 'staff') {
      return <StaffDashboard user={userProfile} />;
    }
    
    // Default: Patient or Doctor Dashboard
    return <Dashboard user={user} />;
  };

  const pageClass = user ? 'dashboard-background' : 'auth-background';

  return (
    <div className={pageClass}>
      <div className="app-container">
        {/* <DataSeeder /> */}
        {user ? renderDashboard() : <Auth />}
      </div>
    </div>
  );
}

export default App;