import express, { type Application } from 'express';
import { authRoute } from './modules/auth/auth.route';



const app: Application = express();
app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({extended:true}))

// route handle

app.use('/api/v1/auth', authRoute)



export default app;