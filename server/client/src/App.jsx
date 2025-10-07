import React, { useState, useEffect } from 'react';

// --- Configuration ---
// It's good practice to have the API URL in one place
const API_URL = 'http://localhost:3001/api';

// --- Main App Component ---
function App() {
  // State to hold user data. null if not logged in.
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // This effect runs once when the app loads to check if a session already exists
  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch(`${API_URL}/session`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include', // Important: This tells fetch to send cookies
        });

        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
        }
      } catch (error) {
        console.error('Session check failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();
  }, []);

  const handleLogout = async () => {
    try {
        await fetch(`${API_URL}/logout`, {
            method: 'POST',
            credentials: 'include',
        });
        setUser(null); // Clear user state on the frontend
    } catch (error) {
        console.error('Logout failed:', error);
    }
  };

  // If still loading the session, show a loading message
  if (isLoading) {
    return <div className="min-h-screen bg-gray-100 flex items-center justify-center">Loading...</div>;
  }

  // Conditional rendering: Show Auth page if not logged in, otherwise show Dashboard
  return (
    <div className="min-h-screen bg-gray-100">
      {user ? (
        <DashboardPage user={user} onLogout={handleLogout} />
      ) : (
        <AuthPage onLoginSuccess={setUser} />
      )}
    </div>
  );
}


// --- Authentication Page Component (Login & Signup) ---
function AuthPage({ onLoginSuccess }) {
  const [isLogin, setIsLogin] = useState(true); // Toggle between login and signup forms
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); // Clear previous errors

    const endpoint = isLogin ? 'login' : 'signup';
    try {
      const response = await fetch(`${API_URL}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        credentials: 'include',
      });

      const data = await response.json();

      if (response.ok) {
        onLoginSuccess(data); // Pass user data up to the App component
      } else {
        setError(data.message || `An error occurred during ${endpoint}.`);
      }
    } catch (err) {
      setError(`Failed to connect to the server.`);
      console.error(err);
    }
  };

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="w-full max-w-md p-8 space-y-8 bg-white rounded-2xl shadow-lg">
        <h2 className="text-3xl font-bold text-center text-gray-900">
          {isLogin ? 'Welcome Back!' : 'Create Your Account'}
        </h2>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4 rounded-md shadow-sm">
            <div>
              <label htmlFor="username" className="sr-only">Username</label>
              <input
                id="username"
                name="username"
                type="text"
                required
                className="relative block w-full px-3 py-3 text-lg placeholder-gray-500 bg-gray-100 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="password" className="sr-only">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                required
                className="relative block w-full px-3 py-3 text-lg placeholder-gray-500 bg-gray-100 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="text-sm text-center text-red-500">{error}</p>}

          <div>
            <button
              type="submit"
              className="relative flex justify-center w-full px-4 py-3 text-lg font-medium text-white bg-indigo-600 border border-transparent rounded-md group hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              {isLogin ? 'Log In' : 'Sign Up'}
            </button>
          </div>
        </form>
        <div className="text-center">
          <button onClick={() => setIsLogin(!isLogin)} className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
            {isLogin ? 'Need an account? Sign up' : 'Already have an account? Log in'}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Dashboard Page Component (Todo List) ---
function DashboardPage({ user, onLogout }) {
    const [tasks, setTasks] = useState([]);
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [error, setError] = useState('');

    // Function to fetch tasks from the server
    const fetchTasks = async () => {
        try {
            const response = await fetch(`${API_URL}/tasks`, {
                method: 'GET',
                credentials: 'include',
            });
            if (response.ok) {
                const data = await response.json();
                setTasks(data);
            } else {
                setError('Failed to fetch tasks.');
            }
        } catch (err) {
            setError('Could not connect to the server to fetch tasks.');
        }
    };

    // useEffect to fetch tasks when the component mounts
    useEffect(() => {
        fetchTasks();
    }, []);

    const handleAddTask = async (e) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;

        try {
            const response = await fetch(`${API_URL}/tasks`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: newTaskTitle }),
                credentials: 'include',
            });
            if (response.ok) {
                const newTask = await response.json();
                setTasks([...tasks, newTask]);
                setNewTaskTitle(''); // Clear input field
            } else {
                const errData = await response.json();
                setError(errData.message || 'Failed to add task.');
            }
        } catch (err) {
            setError('Could not connect to the server to add task.');
        }
    };

    const handleToggleStatus = async (task) => {
        const newStatus = task.status === 'pending' ? 'completed' : 'pending';
        try {
            const response = await fetch(`${API_URL}/tasks/${task.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
                credentials: 'include',
            });
            if(response.ok) {
                // Update the task in the local state
                setTasks(tasks.map(t => t.id === task.id ? { ...t, status: newStatus } : t));
            } else {
                 setError('Failed to update task status.');
            }
        } catch(err) {
             setError('Could not connect to the server to update task.');
        }
    };

    const handleDeleteTask = async (taskId) => {
        try {
             const response = await fetch(`${API_URL}/tasks/${taskId}`, {
                method: 'DELETE',
                credentials: 'include',
            });
            if(response.ok) {
                setTasks(tasks.filter(t => t.id !== taskId));
            } else {
                setError('Failed to delete task.');
            }
        } catch (err) {
             setError('Could not connect to the server to delete task.');
        }
    };

    return (
        <div className="w-full max-w-3xl p-4 mx-auto mt-10">
            <header className="flex items-center justify-between pb-4 mb-6 border-b-2">
                <h1 className="text-4xl font-bold text-gray-800">Welcome, {user.username}!</h1>
                <button
                    onClick={onLogout}
                    className="px-4 py-2 font-semibold text-indigo-600 bg-indigo-100 rounded-md hover:bg-indigo-200"
                >
                    Logout
                </button>
            </header>

            <div className="p-6 bg-white rounded-lg shadow-md">
                <h2 className="mb-4 text-2xl font-semibold">My Tasks</h2>
                <form onSubmit={handleAddTask} className="flex gap-4 mb-6">
                    <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="What needs to be done?"
                        className="flex-grow px-4 py-2 text-lg border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button type="submit" className="px-6 py-2 font-semibold text-white bg-indigo-600 rounded-md hover:bg-indigo-700">Add Task</button>
                </form>

                {error && <p className="mb-4 text-red-500">{error}</p>}

                <ul className="space-y-3">
                    {tasks.length > 0 ? tasks.map(task => (
                        <li key={task.id} className="flex items-center justify-between p-3 transition-all bg-gray-50 rounded-lg hover:bg-gray-100">
                            <span
                                onClick={() => handleToggleStatus(task)}
                                className={`cursor-pointer ${task.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-800'}`}
                            >
                                {task.title}
                            </span>
                             <button
                                onClick={() => handleDeleteTask(task.id)}
                                className="px-3 py-1 text-sm font-semibold text-red-500 bg-red-100 rounded-md hover:bg-red-200"
                             >
                                Delete
                             </button>
                        </li>
                    )) : (
                        <p className="text-gray-500">You have no tasks yet. Add one above!</p>
                    )}
                </ul>
            </div>
        </div>
    );
}

export default App;

