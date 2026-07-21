import React, { useEffect ,useState} from 'react'
import './css/grid.css'

export default function Grid() {
    const [count, setCount] = useState(0);
    useEffect(() => {
        console.log(count);
        
    },[count]);
  return (
    <div className='grid-container'>
        <div className='grid-row'>
            <div className='grid-item'>item 1</div>
            <div className='grid-item'>item 2</div>
            <div className='grid-item'>item 3</div>
            <div className='grid-item'>item 4</div>
            <div className='grid-item'>item 5</div>
            <div className='grid-item'>item 6</div>
            <div className='grid-item'>item 1</div>
            <div className='grid-item'>item 2</div>
            <div className='grid-item'>item 3</div>
            <div className='grid-item'>item 4</div>
            <div className='grid-item'>item 5</div>
            <div className='grid-item'>item 6</div>
        </div>
        <div className='align'>
         <div>   <h1>{count}</h1></div>
            <div ><button onClick={() => setCount(count + 1)}>Click Me</button></div>
        </div>
    </div>
  )
}
  
