const express = require ("express")
const crypto = require ('crypto')
const mongoose = require('mongoose');
const session = require("express-session");
const app = express();
const PORT = 5000;

app.use(express.json());
app.use(session({
  secret: 'superSecretCode',  // Just pick any random text
  resave: false,                      // Always use false
  saveUninitialized: true             // Usually use true
}));
app.use(express.urlencoded({ extended: true })); 


mongoose.connect(`mongodb://127.0.0.1:27017/todoprojectsample`).then(()=> console.log('Connected !!'));

const UserSchema = new mongoose.Schema({
  email:{
    type:String,
    required : true,
    unique:true,
    trim:true,
    lowercase:true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please provide a valid email address'  // Custom error message
    ]
  },
  username: {
    type: String,
    required: true
  },
  password: {
    type: String,
    required: true
  },
  todos: [{
    title: {
      type: String,
      required: true
    },
    description: String,
    completed: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    dueDate: Date,
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    }
  }]

});

const User = mongoose.model('User',UserSchema);




app.delete("/deletetodo/:title",async(req,res)=>{
  if (!req.session.email){
    return res.redirect("/acceuil")
  }

  try{
    const email = req.session.email;
    const {title} = req.params;
    


    const result = await User.updateOne(
      { email: email },
      { $pull: { todos: { title: title } } }
    );
    if (result.modifiedCount === 0) return res.status(200).send({ 
      success: true,
      message: `Todo "${title}" deleted successfully`,
      deletedCount: result.modifiedCount
    });
  }catch(err){
    return res.status(500).send({error:err.message});
  }
})


app.patch("/completetodo/:title",async(req,res)=>{
  if (!req.session.email){
    return res.redirect("/acceuil")
  }
  try{
    const email = req.session.email;
    const {title} = req.params;


    const result = await User.find({ email: email });
    if (result){
      const resultCompletion = await User.updateOne({ email: email, "todos.title": title },{ $set: { "todos.$.completed": true } });
      if (result.modifiedCount === 0) return res.status(500).send({message:"can't be completed"});
      return res.status(200).send(resultCompletion);
    }



  }catch(err){
    return res.status(500).send({error:err.message});
  }
})


app.post("/addtodo",async(req,res)=>{
  if (!req.session.email){
    return res.redirect("/acceuil")
  }
  const email = req.session.email;
  if (!req.body.title) return  res.status(400).send({error:"title is required"});
  const newtodo = {
  createdAt: Date.now(), 
  title: req.body.title,
  description: req.body.description || "",
  completed: false,
  createdAt: new Date()
}
  const user = await User.updateOne({email:email},{$push:{todos:newtodo}});
  return res.status(201).send(newtodo);


})



app.post("/register",async(req,res)=>{
  if (req.session.email){
    res.redirect('/mytodos');
  }

  else{
    try{
      const {email,username,password}=req.body;
      const userExists =await User.findOne({email:email});
      
      if (userExists) return res.status(422).send({
        error:"Account Already exists"});

      const hashedpwd = crypto.createHash('sha256').update(password).digest('hex');
      const userdata = {
          email : email,
          username:username,
          password : hashedpwd
      };

      const newUser = new User(userdata);

      const savedUser = await newUser.save();
      req.session.email=email;
      res.redirect('/mytodos');
      
      
    }catch(err){
      
      res.status(400).json({message:err.message});
      
    }
    
  }
})


app.post("/logout",async(req,res)=>{
  try{
    req.session.destroy();
    return res.status(200).redirect('/acceuil');

  }catch(err){
    return res.status(404).redirect('/could not logout');
  }
})


app.get("/mytodos",async (req,res)=>{
  if  (!req.session.email){
    return res.redirect('/acceuil');
  }
  try{
    const email = req.session.email;
    const user = await User.findOne({email:email});
    
  
    console.log(user);
    res.status(200).send(user.todos);

  }catch(err){
    res.status(404).send({message:err});
  }
})

app.post('/login',async (req, res) => {
  try{
    
    const { email, password } = req.body;
    const hashedpwd = crypto.createHash('sha256').update(password).digest('hex');
    
    const user = await User.findOne({email:email,password:hashedpwd});

    if (!user){
      return res.status(404).json({
        error:"user not found",
        message:"invalid credantials"
      })
    }
    req.session.email = user.email;
    res.status(200).json({loggedin:true});
    res.redirect("/mytodos");
    

    
  }catch(error){
    res.status(500).json({error:error.message});
  }
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});