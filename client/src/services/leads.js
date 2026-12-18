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

const addActivity = async (id, { note, status }) => {
  const response = await axios.post(
    `${baseUrl}/${id}/activities`,
    { note, status },
    config(),
  );
  return response.data;
};

const create = async (lead) => {
  const response = await axios.post(baseUrl, lead, config());
  return response.data;
};

const assign = async (id, assignedTo) => {
  const response = await axios.patch(
    `${baseUrl}/${id}/assignee`,
    { assignedTo },
    config(),
  );
  return response.data;
};

const getSalespeople = async () => {
  const response = await axios.get("/api/users/salespeople", config());
  return response.data;
};

export default {
  setToken,
  getAll,
  getById,
  addActivity,
  create,
  assign,
  getSalespeople,
};
