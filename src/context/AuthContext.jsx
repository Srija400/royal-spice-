
import {
  createContext,
  useContext,
  useState
} from 'react';

import {
  api,
  setSession as saveSession,
  clearSession
} from '../utils/api';

const Ctx = createContext(null);

const SESSION_KEYS = {
  user: {
    token: 'royalSpiceCustomerToken',
    user: 'royalSpiceCustomerUser'
  },
  admin: {
    token: 'royalSpiceAdminToken',
    user: 'royalSpiceAdminUser'
  },
  super_admin: {
    token: 'royalSpiceSuperAdminToken',
    user: 'royalSpiceSuperAdminUser'
  },
  delivery: {
    token: 'royalSpiceDeliveryToken',
    user: 'royalSpiceDeliveryUser'
  }
};

const ACTIVE_ROLE_KEY = 'royalSpiceActiveRole';

function getUserId(user) {
  return user?.id ?? user?.userId ?? user?.ID ?? null;
}

function getSavedSession(role) {
  const keys = SESSION_KEYS[role];
  if (!keys) return null;

  try {
    const savedUser = sessionStorage.getItem(keys.user);
    const savedToken = sessionStorage.getItem(keys.token);

    if (!savedUser || !savedToken) return null;

    return JSON.parse(savedUser);
  } catch {
    return null;
  }
}

function getInitialSession() {
  const role = sessionStorage.getItem(ACTIVE_ROLE_KEY);

  if (role && SESSION_KEYS[role]) {
    const user = getSavedSession(role);

    if (user && user.role === role) {
      return { user, role };
    }
  }

  sessionStorage.removeItem(ACTIVE_ROLE_KEY);

  return {
    user: null,
    role: null
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(getInitialSession);

  const user = session.user;
  const userId = getUserId(user);

  const login = async (
    email,
    password,
    requestedRole,
    extra = {}
  ) => {
    const data = await api('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({
        email,
        password,
        role: requestedRole,
        name: extra.name,
        phone: extra.phone
      })
    });

    if (!data.token || !data.user) {
      throw new Error('Invalid login response from server');
    }

    const actualRole = data.user.role;

    if (!SESSION_KEYS[actualRole]) {
      throw new Error('Invalid account role');
    }

    if (requestedRole && actualRole !== requestedRole) {
      throw new Error(
        `This account is not registered as ${requestedRole.replace('_', ' ')}`
      );
    }

    const keys = SESSION_KEYS[actualRole];

    saveSession(actualRole, data.token);

    sessionStorage.setItem(
      keys.user,
      JSON.stringify(data.user)
    );

    sessionStorage.setItem(ACTIVE_ROLE_KEY, actualRole);

    setSession({
      user: data.user,
      role: actualRole
    });

    return data.user;
  };

  const register = async (name, email, password, phone) => {
    return await api('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({
        name,
        email,
        password,
        phone
      })
    });
  };

  const logout = () => {
    const currentRole = session.role;
    const currentKeys = SESSION_KEYS[currentRole];

    if (currentKeys) {
      sessionStorage.removeItem(currentKeys.user);
    }

    clearSession(currentRole);
    sessionStorage.removeItem(ACTIVE_ROLE_KEY);

    setSession({
      user: null,
      role: null
    });
  };

  return (
    <Ctx.Provider
      value={{
        user,
        userId,
        currentUser: user,
        activeRole: session.role,
        login,
        register,
        logout
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
