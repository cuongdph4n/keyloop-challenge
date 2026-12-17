import axios from "axios";

const baseUrl = "/api/leads";
let token = null;

const setToken = (newToken) => {
  token = newToken ? `Bearer ${newToken}` : null;
};

const config = () => ({ headers: { Authorization: token } });

const getAll = async () => {
  const response = await axios.get(baseUrl, config());
  return response.data;
};

const getById = async (id) => {
  const response = await axios.get(`${baseUrl}/${id}`, config());
  return response.data;
};

const addActivity = async (id, note) => {
  const response = await axios.post(
    `${baseUrl}/${id}/activities`,
    { note },
    config(),
  );
  return response.data;
};

export default { setToken, getAll, getById, addActivity };
