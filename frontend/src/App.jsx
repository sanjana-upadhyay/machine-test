
import React, { useEffect, useState } from "react";
import {
  BrowserRouter, Routes, Route, Navigate,
  Link, useNavigate
} from "react-router-dom";
import axios from "axios";
import "./App.css";

const API = "http://localhost:5000/api";

const getToken = () => sessionStorage.getItem("token");
const getUser = () => JSON.parse(sessionStorage.getItem("user") || "null");

const api = axios.create({ baseURL: API });

api.interceptors.request.use(config => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      sessionStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

function Header() {
  const [user, setUser] = useState(getUser());
  const navigate = useNavigate();

  function logout() {
    sessionStorage.clear();
    setUser(null);
    navigate("/login");
  }

  return (
    <header>
      <h2>User Management</h2>
      <nav>
        {user ? (
          <>
            <span>{user.name} ({user.role})</span>
            <button onClick={logout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/signup">Signup</Link>
          </>
        )}
      </nav>
    </header>
  );
}

function ProtectedRoute({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

function GuestRoute({ children }) {
  return getToken() ? <Navigate to="/dashboard" replace /> : children;
}

function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "", email: "", password: "", role: "User"
  });
  const [message, setMessage] = useState("");

  async function submit(e) {
    e.preventDefault();
    try {
      const res = await axios.post(`${API}/auth/signup`, form);
      setMessage(res.data.message);
      setTimeout(() => navigate("/login"), 800);
    } catch (err) {
      setMessage(err.response?.data?.message || "Signup failed");
    }
  }

  return (
    <div className="auth-card">
      <h2>Create Account</h2>
      <form onSubmit={submit}>
        <input placeholder="Full Name" required
          value={form.name}
          onChange={e => setForm({...form, name:e.target.value})} />

        <input type="email" placeholder="Email" required
          value={form.email}
          onChange={e => setForm({...form, email:e.target.value})} />

        <input type="password" placeholder="Password (min 6)"
          minLength="6" required
          value={form.password}
          onChange={e => setForm({...form, password:e.target.value})} />

        <select value={form.role}
          onChange={e => setForm({...form, role:e.target.value})}>
          <option value="User">User</option>
          <option value="Admin">Admin</option>
        </select>

        <button type="submit">Sign Up</button>
      </form>
      {message && <p>{message}</p>}
      <p>Already registered? <Link to="/login">Login</Link></p>
    </div>
  );
}

function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email:"", password:"" });
  const [message, setMessage] = useState("");

  async function submit(e) {
    e.preventDefault();
    try {
      const res = await axios.post(`${API}/auth/login`, form);
      sessionStorage.setItem("token", res.data.token);
      sessionStorage.setItem("user", JSON.stringify(res.data.user));
      navigate("/dashboard");
      window.location.reload();
    } catch (err) {
      setMessage(err.response?.data?.message || "Login failed");
    }
  }

  return (
    <div className="auth-card">
      <h2>Welcome Back</h2>
      <form onSubmit={submit}>
        <input type="email" placeholder="Email" required
          value={form.email}
          onChange={e => setForm({...form, email:e.target.value})} />

        <input type="password" placeholder="Password" required
          value={form.password}
          onChange={e => setForm({...form, password:e.target.value})} />

        <button type="submit">Login</button>
      </form>
      {message && <p className="error">{message}</p>}
      <p>New user? <Link to="/signup">Create account</Link></p>
    </div>
  );
}

function Dashboard() {
  const user = getUser();
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name:"", email:"", password:"", role:"User"
  });

  async function loadUsers() {
    try {
      const res = await api.get("/users");
      setUsers(res.data.users);
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not load users");
    }
  }

  useEffect(() => {
    if (user?.role === "Admin") loadUsers();
  }, []);

  function openAdd() {
    setEditing("new");
    setForm({ name:"", email:"", password:"", role:"User" });
    setMessage("");
  }

  function openEdit(item) {
    setEditing(item._id);
    setForm({
      name:item.name,
      email:item.email,
      password:"",
      role:item.role
    });
    setMessage("");
  }

  async function saveUser(e) {
    e.preventDefault();
    try {
      if (editing === "new") {
        await api.post("/users", form);
        setMessage("User added successfully");
      } else {
        const data = {...form};
        if (!data.password) delete data.password;
        await api.put(`/users/${editing}`, data);
        setMessage("User updated successfully");
      }
      setEditing(null);
      loadUsers();
    } catch (err) {
      setMessage(err.response?.data?.message || "Operation failed");
    }
  }

  async function deleteUser(id) {
    if (!window.confirm("Delete this user?")) return;
    try {
      await api.delete(`/users/${id}`);
      setMessage("User deleted successfully");
      loadUsers();
    } catch (err) {
      setMessage(err.response?.data?.message || "Delete failed");
    }
  }

  if (!user) return <Navigate to="/login" />;

  if (user.role !== "Admin") {
    return (
      <main className="dashboard">
        <div className="welcome">
          <h1>Welcome, {user.name}!</h1>
          <p>You are successfully logged in.</p>
          <h3>Your Role: User</h3>
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <div className="dashboard-heading">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Welcome, {user.name}</p>
        </div>
        <button onClick={openAdd}>+ Add User</button>
      </div>

      {message && <p className="message">{message}</p>}

      <h3>All Registered Users ({users.length})</h3>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(item => (
              <tr key={item._id}>
                <td>{item.name}</td>
                <td>{item.email}</td>
                <td>{item.role}</td>
                <td>
                  <button className="edit"
                    onClick={() => openEdit(item)}>Edit</button>
                  <button className="delete"
                    onClick={() => deleteUser(item._id)}
                    disabled={String(item._id) === String(user.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing !== null && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>{editing === "new" ? "Add User" : "Edit User"}</h2>
            <form onSubmit={saveUser}>
              <input placeholder="Full Name" required
                value={form.name}
                onChange={e => setForm({...form, name:e.target.value})} />

              <input type="email" placeholder="Email" required
                value={form.email}
                onChange={e => setForm({...form, email:e.target.value})} />

              <input type="password"
                placeholder={editing === "new" ? "Password (min 6)" : "New password (optional)"}
                minLength="6"
                required={editing === "new"}
                value={form.password}
                onChange={e => setForm({...form, password:e.target.value})} />

              <select value={form.role}
                onChange={e => setForm({...form, role:e.target.value})}>
                <option value="User">User</option>
                <option value="Admin">Admin</option>
              </select>

              <button type="submit">Save</button>
              <button type="button" className="cancel"
                onClick={() => setEditing(null)}>Cancel</button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Header />
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" />} />
        <Route path="/signup"
          element={<GuestRoute><Signup /></GuestRoute>} />
        <Route path="/login"
          element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/dashboard"
          element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
