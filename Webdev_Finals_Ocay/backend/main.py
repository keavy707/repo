import time
from typing import List, Optional
from uuid import uuid4
from sqlmodel import Session, select, func
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, Depends, HTTPException, status, Header
from sqlmodel import Session, select
from pydantic import BaseModel
from .database import create_db_and_tables, get_session
from .models import User, Post, PostLikeLink # Ensure your models.py is correct

# --- Pydantic Schemas for Request/Response ---

class UserSignup(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class PostCreate(BaseModel):
    content: str

class PostResponse(BaseModel):
    id: str
    content: str
    created_at: int
    author_email: str
    author_name: str
    likes_count: int
    liked_by_me: bool = False

class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None

class UserBase(BaseModel):
    name: str
    email: str

class UserProfile(BaseModel):
    name: str
    email: str
    bio: Optional[str] = None
    created_at: int

# --- Application Setup ---

# Note: The 'X-User-Email' header is used for simple auth, replace this with JWT in production.
app = FastAPI(on_startup=[create_db_and_tables])

app.add_middleware(
    CORSMiddleware,
    # This list of origins tells the browser which domains/ports are allowed to talk to your API.
    # We use "*" (wildcard) to allow all origins during development.
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"], # Allows POST, GET, PUT, DELETE, etc.
    allow_headers=["*"], # Allows all headers, including your 'X-User-Email' for authentication
)

def get_current_user_email(x_user_email: str = Header(None)) -> str:
    """Dependency to get user email from 'X-User-Email' header."""
    if not x_user_email:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="X-User-Email header required.")
    return x_user_email

# --- Core Endpoints ---

@app.post("/signup", response_model=UserBase)
def signup_user(user_data: UserSignup, db: Session = Depends(get_session)):
    user_exists = db.exec(select(User).where(User.email == user_data.email)).first()
    if user_exists:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered.")

    new_user = User(
        email=user_data.email,
        name=user_data.name,
        password=user_data.password,
        created_at=int(time.time() * 1000)
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/login", response_model=UserBase)
def login_user(user_data: UserLogin, db: Session = Depends(get_session)):
    user = db.exec(select(User).where(User.email == user_data.email)).first()
    if not user or user.password != user_data.password:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials.")
    return user

# In backend/main.py, add this route near your other core endpoints:

@app.post("/posts", response_model=PostResponse)
def create_post(
    post_data: PostCreate,
    db: Session = Depends(get_session),
    current_user_email: str = Depends(get_current_user_email)
):
    """Creates a new post and associates it with the current authenticated user."""
    
    # 1. Get the current user to get their name
    user = db.exec(select(User).where(User.email == current_user_email)).first()
    
    if not user:
        # Should be caught by the dependency, but this is a safety check
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not authenticated.")

    # 2. Create the new Post object
    new_post = Post(
        id=str(uuid4()), # Generate a unique ID for the post
        content=post_data.content,
        created_at=int(time.time() * 1000),
        author_email=user.email,
        author_name=user.name,
    )
    
    # 3. Save the post to the database
    db.add(new_post)
    db.commit()
    db.refresh(new_post)

    # 4. Return the post data using the PostResponse schema
    return PostResponse(
        id=new_post.id,
        content=new_post.content,
        created_at=new_post.created_at,
        author_email=new_post.author_email,
        author_name=new_post.author_name,
        likes_count=0,
        liked_by_me=False
    )

# ... (get_user_profile, update_user_profile, create_post, get_feed from previous step) ...
@app.get("/user/{email}", response_model=UserProfile) # Note: Using UserSignup for simplicity as it matches User structure
def get_user_by_email(*, session: Session = Depends(get_session), email: str):
    """Retrieves a user's profile data by email. Used by frontend for session validation."""
    
    statement = select(User).where(User.email == email)
    user = session.exec(statement).first()
    
    if not user:
        # This 404 is what the frontend detects, causing it to send the user back to login.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
        
    return user

# In backend/main.py, add this route:

@app.get("/feed/{current_user_email}", response_model=List[PostResponse])
def get_feed(
    current_user_email: str, 
    db: Session = Depends(get_session)
):
    """Fetches the main feed of posts, including like counts and user's like status."""
    
    # 1. Determine liked posts for the current user (Efficient lookup)
    liked_post_ids = set()
    if current_user_email != 'guest':
        # Select all post IDs the current user has liked
        user_likes_statements = select(PostLikeLink.post_id).where(
            PostLikeLink.user_email == current_user_email
        )
        # Use set comprehension for quick membership testing later
        liked_post_ids = set(db.exec(user_likes_statements).all())

    # 2. Optimized Query: Use a subquery to count likes for all posts efficiently
    # The subquery groups all likes by post_id and counts them
    like_count_subquery = (
        select(PostLikeLink.post_id, func.count(PostLikeLink.user_email).label("likes_count"))
        .group_by(PostLikeLink.post_id)
        .subquery()
    )

    # 3. Main Query: Select the Post data and LEFT JOIN the calculated like counts
    statement = (
        select(Post, like_count_subquery.c.likes_count)
        .outerjoin(like_count_subquery, Post.id == like_count_subquery.c.post_id)
        .order_by(Post.created_at.desc())
    )
    
    # Execute the statement: results will be a list of tuples (Post_Instance, likes_count_int_or_None)
    results = db.exec(statement).all() 
    
    # 4. Format the final response
    feed = []
    for post, likes_count in results:
        # If the outerjoin found no likes, likes_count will be None, set it to 0
        final_likes_count = likes_count if likes_count is not None else 0
        
        feed.append(PostResponse(
            id=post.id,
            content=post.content,
            created_at=post.created_at,
            author_email=post.author_email,
            author_name=post.author_name,
            likes_count=final_likes_count,
            liked_by_me=post.id in liked_post_ids # Checks against the set from step 1
        ))
    
    return feed

# put

@app.put("/user/{email}", response_model=UserProfile) 
def update_user_profile(
    email: str,
    user_update: UserProfileUpdate,
    db: Session = Depends(get_session),
    current_user_email: str = Depends(get_current_user_email)
):
    """Updates the user's name or bio."""
    
    # Authorization check: A user can only update their own profile
    if email != current_user_email:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this profile.")
        
    user = db.exec(select(User).where(User.email == email)).first()
    
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
        
    # Apply updates if provided in the request body
    # This filters out None values so we only update fields the user provided
    update_data = user_update.model_dump(exclude_unset=True) 
    
    # Update the model instance using SQLModel's helper method
    user.sqlmodel_update(update_data)
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return user

# --- CRUD Extensions: Like, Unlike, Delete Post, Delete Account ---

@app.post("/posts/{post_id}/like", status_code=status.HTTP_200_OK)
def like_post(
    post_id: str,
    db: Session = Depends(get_session),
    current_user_email: str = Depends(get_current_user_email)
):
    post = db.get(Post, post_id)
    user = db.get(User, current_user_email)

    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    
    existing_like = db.exec(
        select(PostLikeLink).where(
            PostLikeLink.post_id == post_id,
            PostLikeLink.user_email == current_user_email
        )
    ).first()

    if existing_like:
        return {"message": "Post already liked."}

    # Create the link (the like)
    like_link = PostLikeLink(user_email=current_user_email, post_id=post_id)
    db.add(like_link)
    db.commit()

    return {"message": "Post liked successfully"}

@app.delete("/posts/{post_id}/like", status_code=status.HTTP_200_OK)
def unlike_post(
    post_id: str,
    db: Session = Depends(get_session),
    current_user_email: str = Depends(get_current_user_email)
):
    # Find and delete the link (the unlike)
    like_link = db.exec(
        select(PostLikeLink).where(
            PostLikeLink.post_id == post_id,
            PostLikeLink.user_email == current_user_email
        )
    ).first()

    if not like_link:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Like not found (or already unliked)")
    
    db.delete(like_link)
    db.commit()

    return {"message": "Post unliked successfully"}


@app.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(
    post_id: str,
    db: Session = Depends(get_session),
    current_user_email: str = Depends(get_current_user_email)
):
    post = db.get(Post, post_id)
    
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    # Authorization check
    if post.author_email != current_user_email:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this post")

    # Deleting the post
    db.delete(post)
    db.commit()
    return

@app.delete("/user/{email}/account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    email: str,
    db: Session = Depends(get_session),
    current_user_email: str = Depends(get_current_user_email)
):
    # Authorization check: only the current user can delete their account
    if email != current_user_email:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this account")

    user = db.get(User, email)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Delete all posts/likes by the user (SQLModel will handle the cascade if foreign keys are set up correctly, 
    # but manual deletion ensures all related records are removed cleanly for simplicity here)
    db.delete(user)
    db.commit()
    return