import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";

import Layout from "@/components/Layout";
import Explorer from "@/pages/Explorer";
import EntityDetail from "@/pages/EntityDetail";
import Collections from "@/pages/Collections";
import CollectionDetail from "@/pages/CollectionDetail";
import SearchPage from "@/pages/SearchPage";
import Contribute from "@/pages/Contribute";
import Profile from "@/pages/Profile";
import Login from "@/pages/Login";
import Register from "@/pages/Register";

function App() {
    return (
        <div className="App">
            <AuthProvider>
                <BrowserRouter>
                    <Routes>
                        <Route element={<Layout />}>
                            <Route path="/" element={<Explorer />} />
                            <Route path="/entity/:slug" element={<EntityDetail />} />
                            <Route path="/collections" element={<Collections />} />
                            <Route path="/collections/:slug" element={<CollectionDetail />} />
                            <Route path="/search" element={<SearchPage />} />
                            <Route path="/contribute" element={<Contribute />} />
                            <Route path="/profile" element={<Profile />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                        </Route>
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
            <Toaster position="top-center" richColors />
        </div>
    );
}

export default App;
