const express = require('express');
const fs = require('fs').promises;
const cors = require('cors');
const session = require('express-session');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3001;

// --- Middleware ---

// Enable CORS to allow the React frontend to communicate with the server
app.use(cors({
  origin: 'http://localhost:5173', // The address of your React app
  credentials: true, // Allow cookies to be sent
}));

// Parse JSON request bodies
app.use(express.json());

// Session management configuration
app.use(session({
  secret: 'a_very_secret_key_that_should_be_in_env_vars', // A secret key for signing the session ID cookie
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to true if using HTTPS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // Cookie expires in 1 day
  }
}));

// --- Helper Functions to Read/Write JSON Files ---

const USERS_FILE = './users.json';
const TASKS_FILE = './tasks.json';

async function readData(filePath) {
  try {
    const data = await fs.readFile(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    // If the file doesn't exist, return an empty array
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function writeData(filePath, data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// --- Authentication Middleware ---
// This function checks if a user is logged in before allowing access to protected routes
const isAuthenticated = (req, res, next) => {
  if (req.session.userId) {
    next(); // User is logged in, proceed to the next middleware/route handler
  } else {
    res.status(401).json({ message: 'Unauthorized: You must be logged in.' });
  }
};


// --- API Endpoints ---

// 1. User Signup
app.post('/api/signup', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  const users = await readData(USERS_FILE);
  if (users.find(u => u.username === username)) {
    return res.status(409).json({ message: 'Username already exists.' });
  }

  const newUser = { id: uuidv4(), username, password }; // Note: In production, hash the password!
  users.push(newUser);
  await writeData(USERS_FILE, users);

  // Automatically log the user in by creating a session
  req.session.userId = newUser.id;
  res.status(201).json({ id: newUser.id, username: newUser.username });
});

// 2. User Login
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const users = await readData(USERS_FILE);
  const user = users.find(u => u.username === username && u.password === password);

  if (user) {
    req.session.userId = user.id; // Create a session for the user
    res.status(200).json({ id: user.id, username: user.username });
  } else {
    res.status(401).json({ message: 'Invalid username or password.' });
  }
});

// 3. User Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ message: 'Could not log out, please try again.' });
    }
    res.clearCookie('connect.sid'); // Clear the session cookie
    res.status(200).json({ message: 'Logged out successfully.' });
  });
});

// 4. Check Session Status
// An endpoint to let the frontend know if a user is currently logged in
app.get('/api/session', isAuthenticated, async (req, res) => {
    const users = await readData(USERS_FILE);
    const user = users.find(u => u.id === req.session.userId);
    if(user) {
         res.status(200).json({ id: user.id, username: user.username });
    } else {
        res.status(404).json({ message: 'User not found' });
    }
});


// --- Todo Task Endpoints (Protected by isAuthenticated middleware) ---

// 5. Get all tasks for the logged-in user
app.get('/api/tasks', isAuthenticated, async (req, res) => {
  const tasks = await readData(TASKS_FILE);
  const userTasks = tasks.filter(task => task.userId === req.session.userId);
  res.status(200).json(userTasks);
});

// 6. Add a new task for the logged-in user
app.post('/api/tasks', isAuthenticated, async (req, res) => {
  const { title } = req.body;
  if (!title) {
    return res.status(400).json({ message: 'Task title is required.' });
  }

  const tasks = await readData(TASKS_FILE);
  const newTask = {
    id: uuidv4(),
    userId: req.session.userId,
    title,
    status: 'pending',
  };
  tasks.push(newTask);
  await writeData(TASKS_FILE, tasks);
  res.status(201).json(newTask);
});

// 7. Update a task's status
app.put('/api/tasks/:id', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const tasks = await readData(TASKS_FILE);
  const taskIndex = tasks.findIndex(task => task.id === id && task.userId === req.session.userId);

  if (taskIndex !== -1) {
    tasks[taskIndex].status = status;
    await writeData(TASKS_FILE, tasks);
    res.status(200).json(tasks[taskIndex]);
  } else {
    res.status(404).json({ message: 'Task not found or you do not have permission to edit it.' });
  }
});

// 8. Delete a task
app.delete('/api/tasks/:id', isAuthenticated, async (req, res) => {
  const { id } = req.params;
  let tasks = await readData(TASKS_FILE);
  const taskIndex = tasks.findIndex(t => t.id === id);

  // Ensure the task exists and belongs to the logged-in user
  if (taskIndex === -1 || tasks[taskIndex].userId !== req.session.userId) {
      return res.status(404).json({ message: 'Task not found or you do not have permission to delete it.' });
  }
  
  tasks = tasks.filter(task => task.id !== id);
  await writeData(TASKS_FILE, tasks);
  res.status(204).send(); // 204 No Content is standard for a successful delete
});


// --- Start Server ---
app.listen(PORT, () => {
  console.log(`Todo app server running at http://localhost:${PORT}`);
});

