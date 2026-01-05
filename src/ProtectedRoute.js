import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext'; // Assuming you have an AuthContext

const ProtectedRoute = ({ children, allowedDepartments }) => {
  const { user, userProfile, loading } = useAuth();

  // 1. Show a loading spinner while checking auth status
  if (loading) {
    return <div>Loading access permissions...</div>;
  }

  // 2. If not logged in, kick them to the login page
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // 3. Check Department Logic
  // We check if the user's department is in the list of allowed departments for this page.
  // We use 'userProfile' because that's where we stored the 'department' field in Firestore.
  if (allowedDepartments && !allowedDepartments.includes(userProfile?.department)) {
    // If they are logged in but wrong department, send them to an unauthorized page or home
    return <div style={{textAlign: 'center', marginTop: '50px'}}>
      <h2>Access Denied</h2>
      <p>You are logged in as <strong>{userProfile?.department}</strong>.</p>
      <p>You do not have permission to view this page.</p>
    </div>;
  }

  // 4. If all checks pass, render the page
  return children;
};

export default ProtectedRoute;