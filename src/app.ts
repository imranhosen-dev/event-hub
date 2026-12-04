import express, { type Application } from 'express';
import { authRoute } from './modules/auth/auth.route';
import { eventRoute } from './modules/event/event.route';
import { bookingRoute } from './modules/booking/booking.route';



const app: Application = express();
app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({extended:true}))

// route handle

app.use('/api/v1/auth', authRoute);
app.use('/api/v1/events', eventRoute);
app.use('/api/v1/bookings', bookingRoute)



export default app;